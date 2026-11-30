// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {DevicePassport} from "./DevicePassport.sol";
import {IAggregatorV3} from "../interfaces/IAggregatorV3.sol";

contract VoltVaultEscrow is AccessControl, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    bytes32 public constant INSPECTOR_ROLE = keccak256("INSPECTOR_ROLE");
    bytes32 public constant ARBITRATOR_ROLE = keccak256("ARBITRATOR_ROLE");
    uint16 public constant MAX_FEE_BPS = 1000;
    uint64 public constant INSPECTION_WINDOW = 3 days;

    enum ListingMode {
        None,
        RentOnly,
        SaleOnly,
        RentAndSale
    }

    enum RentalStatus {
        PendingHandover,
        Active,
        ReturnRequested,
        Completed,
        Disputed,
        Cancelled
    }

    enum SaleStatus {
        Escrowed,
        Completed,
        Disputed,
        Refunded
    }

    enum DisputeTarget {
        Rental,
        Consignment
    }

    struct Listing {
        address lessor;
        ListingMode mode;
        uint256 dailyRentUsd;
        uint256 depositUsd;
        uint256 lateFeePerDayUsd;
        uint256 salePriceUsd;
        uint16 minDays;
        uint16 maxDays;
        bool active;
    }

    struct RentalOrder {
        uint256 orderId;
        uint256 tokenId;
        address lessor;
        address renter;
        address paymentToken;
        uint16 rentalDays;
        uint256 rentAmount;
        uint256 depositAmount;
        uint256 lateFeePerDay;
        uint64 createdAt;
        uint64 startTime;
        uint64 dueTime;
        uint64 returnRequestedAt;
        string handoverEvidenceCid;
        string returnEvidenceCid;
        RentalStatus status;
    }

    struct ConsignmentOrder {
        uint256 orderId;
        uint256 tokenId;
        address seller;
        address buyer;
        address paymentToken;
        uint256 price;
        uint64 createdAt;
        uint64 inspectionDeadline;
        string handoverEvidenceCid;
        SaleStatus status;
    }

    struct Dispute {
        uint256 disputeId;
        DisputeTarget target;
        uint256 orderId;
        address initiator;
        string evidenceCid;
        string counterEvidenceCid;
        bool resolved;
        uint16 awardBps;
        address resolvedBy;
    }

    DevicePassport public immutable passport;
    IERC20 public immutable vusd;
    IAggregatorV3 public ethUsdFeed;

    uint16 public rentalFeeBps = 500;
    uint16 public saleFeeBps = 250;
    uint256 public nextRentalId = 1;
    uint256 public nextConsignmentId = 1;
    uint256 public nextDisputeId = 1;
    uint256 public totalRentalVolumeUsd;
    uint256 public totalSaleVolumeUsd;

    mapping(uint256 => Listing) public listings;
    mapping(uint256 => RentalOrder) public rentals;
    mapping(uint256 => ConsignmentOrder) public consignments;
    mapping(uint256 => Dispute) public disputes;
    mapping(address => mapping(address => uint256)) public claimable;
    mapping(address => uint256) public treasuryFees;
    mapping(address => uint256) public completedOrders;
    mapping(address => uint256) public disputesLost;

    event ListingUpdated(uint256 indexed tokenId, address indexed lessor, ListingMode mode, uint256 dailyRentUsd, uint256 salePriceUsd, bool active);
    event RentalCreated(uint256 indexed orderId, uint256 indexed tokenId, address indexed renter, address paymentToken, uint16 rentalDays, uint256 rentAmount, uint256 depositAmount);
    event RentalHandedOver(uint256 indexed orderId, uint256 indexed tokenId, uint64 dueTime, string evidenceCid);
    event RentalReturnRequested(uint256 indexed orderId, uint256 indexed tokenId, string evidenceCid);
    event RentalCompleted(uint256 indexed orderId, uint256 indexed tokenId, uint256 latePenalty, uint256 fee);
    event RentalCancelled(uint256 indexed orderId, uint256 indexed tokenId);
    event ConsignmentCreated(uint256 indexed orderId, uint256 indexed tokenId, address indexed buyer, address paymentToken, uint256 price);
    event ConsignmentCompleted(uint256 indexed orderId, uint256 indexed tokenId, address indexed buyer, uint256 fee);
    event DisputeRaised(uint256 indexed disputeId, DisputeTarget target, uint256 indexed orderId, address indexed initiator, string evidenceCid);
    event CounterEvidenceSubmitted(uint256 indexed disputeId, address indexed party, string evidenceCid);
    event DisputeResolved(uint256 indexed disputeId, DisputeTarget target, uint256 indexed orderId, uint16 awardBps, address arbitrator);
    event Withdrawn(address indexed user, address indexed token, uint256 amount);
    event FeesUpdated(uint16 rentalFeeBps, uint16 saleFeeBps);
    event PriceFeedUpdated(address indexed newFeed);

    error NotDeviceOwner();
    error DeviceNotVerified();
    error NotApproved();
    error DeviceLocked();
    error InvalidListingConfig();
    error ListingNotActive();
    error SelfTradeForbidden();
    error InvalidDuration();
    error InvalidPayment();
    error InvalidStatus();
    error UnauthorizedActor();
    error InspectionNotExpired();
    error AlreadyResolved();
    error InvalidBps();
    error NothingToWithdraw();
    error EthTransferFailed();
    error InvalidOraclePrice();

    constructor(address passportAddr, address vusdAddr, address feedAddr, address admin) {
        passport = DevicePassport(passportAddr);
        vusd = IERC20(vusdAddr);
        ethUsdFeed = IAggregatorV3(feedAddr);
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function usdToEth(uint256 usdAmount18) public view returns (uint256) {
        (, int256 price, , , ) = ethUsdFeed.latestRoundData();
        if (price <= 0) revert InvalidOraclePrice();
        uint8 dec = ethUsdFeed.decimals();
        return (usdAmount18 * (10 ** dec)) / uint256(price);
    }

    function createListing(
        uint256 tokenId,
        ListingMode mode,
        uint256 dailyRentUsd,
        uint256 depositUsd,
        uint256 lateFeePerDayUsd,
        uint256 salePriceUsd,
        uint16 minDays,
        uint16 maxDays
    ) external whenNotPaused {
        if (passport.ownerOf(tokenId) != msg.sender) revert NotDeviceOwner();
        if (!passport.isVerified(tokenId)) revert DeviceNotVerified();
        if (passport.locked(tokenId)) revert DeviceLocked();
        if (!passport.isApprovedForAll(msg.sender, address(this)) && passport.getApproved(tokenId) != address(this)) {
            revert NotApproved();
        }
        if (mode == ListingMode.None) revert InvalidListingConfig();
        if (mode == ListingMode.RentOnly || mode == ListingMode.RentAndSale) {
            if (dailyRentUsd == 0 || depositUsd == 0 || minDays == 0 || maxDays < minDays) revert InvalidListingConfig();
        }
        if (mode == ListingMode.SaleOnly || mode == ListingMode.RentAndSale) {
            if (salePriceUsd == 0) revert InvalidListingConfig();
        }

        listings[tokenId] = Listing({
            lessor: msg.sender,
            mode: mode,
            dailyRentUsd: dailyRentUsd,
            depositUsd: depositUsd,
            lateFeePerDayUsd: lateFeePerDayUsd,
            salePriceUsd: salePriceUsd,
            minDays: minDays,
            maxDays: maxDays,
            active: true
        });

        emit ListingUpdated(tokenId, msg.sender, mode, dailyRentUsd, salePriceUsd, true);
    }

    function cancelListing(uint256 tokenId) external {
        Listing storage item = listings[tokenId];
        if (!item.active) revert ListingNotActive();
        if (item.lessor != msg.sender && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) revert UnauthorizedActor();
        if (passport.locked(tokenId)) revert DeviceLocked();
        item.active = false;
        emit ListingUpdated(tokenId, item.lessor, item.mode, item.dailyRentUsd, item.salePriceUsd, false);
    }

    function startRental(uint256 tokenId, uint16 rentalDays, bool payWithEth)
        external
        payable
        nonReentrant
        whenNotPaused
        returns (uint256 orderId)
    {
        Listing storage item = listings[tokenId];
        if (!item.active || (item.mode != ListingMode.RentOnly && item.mode != ListingMode.RentAndSale)) {
            revert ListingNotActive();
        }
        if (passport.locked(tokenId)) revert DeviceLocked();
        if (msg.sender == item.lessor || passport.ownerOf(tokenId) == msg.sender) revert SelfTradeForbidden();
        if (rentalDays < item.minDays || rentalDays > item.maxDays) revert InvalidDuration();

        uint256 rentUsd = item.dailyRentUsd * rentalDays;
        totalRentalVolumeUsd += rentUsd;

        uint256 rentAmt = payWithEth ? usdToEth(rentUsd) : rentUsd;
        uint256 depositAmt = payWithEth ? usdToEth(item.depositUsd) : item.depositUsd;
        uint256 lateFeeAmt = payWithEth ? usdToEth(item.lateFeePerDayUsd) : item.lateFeePerDayUsd;
        address payToken = _collectPayment(payWithEth, rentAmt + depositAmt);

        passport.setLocked(tokenId, true);
        orderId = nextRentalId++;

        rentals[orderId] = RentalOrder({
            orderId: orderId,
            tokenId: tokenId,
            lessor: item.lessor,
            renter: msg.sender,
            paymentToken: payToken,
            rentalDays: rentalDays,
            rentAmount: rentAmt,
            depositAmount: depositAmt,
            lateFeePerDay: lateFeeAmt,
            createdAt: uint64(block.timestamp),
            startTime: 0,
            dueTime: 0,
            returnRequestedAt: 0,
            handoverEvidenceCid: "",
            returnEvidenceCid: "",
            status: RentalStatus.PendingHandover
        });

        emit RentalCreated(orderId, tokenId, msg.sender, payToken, rentalDays, rentAmt, depositAmt);
    }

    function cancelPendingRental(uint256 orderId) external nonReentrant {
        RentalOrder storage order = rentals[orderId];
        if (order.status != RentalStatus.PendingHandover) revert InvalidStatus();
        if (msg.sender != order.renter && msg.sender != order.lessor) revert UnauthorizedActor();

        order.status = RentalStatus.Cancelled;
        passport.setLocked(order.tokenId, false);
        claimable[order.renter][order.paymentToken] += order.rentAmount + order.depositAmount;
        emit RentalCancelled(orderId, order.tokenId);
    }

    function confirmHandover(uint256 orderId, string calldata evidenceCid) external {
        RentalOrder storage order = rentals[orderId];
        if (order.status != RentalStatus.PendingHandover) revert InvalidStatus();
        if (msg.sender != order.lessor) revert UnauthorizedActor();

        uint64 start = uint64(block.timestamp);
        uint64 due = start + uint64(order.rentalDays) * 1 days;

        order.startTime = start;
        order.dueTime = due;
        order.handoverEvidenceCid = evidenceCid;
        order.status = RentalStatus.Active;

        passport.setUser(order.tokenId, order.renter, due);
        emit RentalHandedOver(orderId, order.tokenId, due, evidenceCid);
    }

    function requestReturn(uint256 orderId, string calldata returnEvidenceCid) external {
        RentalOrder storage order = rentals[orderId];
        if (order.status != RentalStatus.Active) revert InvalidStatus();
        if (msg.sender != order.renter) revert UnauthorizedActor();

        order.returnRequestedAt = uint64(block.timestamp);
        order.returnEvidenceCid = returnEvidenceCid;
        order.status = RentalStatus.ReturnRequested;
        emit RentalReturnRequested(orderId, order.tokenId, returnEvidenceCid);
    }

    function completeReturn(uint256 orderId) external nonReentrant {
        RentalOrder storage order = rentals[orderId];
        if (order.status != RentalStatus.ReturnRequested) revert InvalidStatus();
        if (msg.sender != order.lessor) revert UnauthorizedActor();

        uint256 latePenalty = 0;
        if (order.returnRequestedAt > order.dueTime && order.lateFeePerDay > 0) {
            uint256 overdue = uint256(order.returnRequestedAt - order.dueTime);
            uint256 lateDays = (overdue + 1 days - 1) / 1 days;
            latePenalty = lateDays * order.lateFeePerDay;
            if (latePenalty > order.depositAmount) latePenalty = order.depositAmount;
        }

        uint256 fee = (order.rentAmount * rentalFeeBps) / 10000;
        uint256 lessorShare = (order.rentAmount - fee) + latePenalty;
        uint256 renterRefund = order.depositAmount - latePenalty;

        treasuryFees[order.paymentToken] += fee;
        claimable[order.lessor][order.paymentToken] += lessorShare;
        if (renterRefund > 0) {
            claimable[order.renter][order.paymentToken] += renterRefund;
        }

        order.status = RentalStatus.Completed;
        completedOrders[order.lessor] += 1;
        completedOrders[order.renter] += 1;

        passport.setUser(order.tokenId, address(0), 0);
        passport.setLocked(order.tokenId, false);
        emit RentalCompleted(orderId, order.tokenId, latePenalty, fee);
    }

    function buyConsignment(uint256 tokenId, bool payWithEth)
        external
        payable
        nonReentrant
        whenNotPaused
        returns (uint256 orderId)
    {
        Listing storage item = listings[tokenId];
        if (!item.active || (item.mode != ListingMode.SaleOnly && item.mode != ListingMode.RentAndSale)) {
            revert ListingNotActive();
        }
        if (passport.locked(tokenId)) revert DeviceLocked();
        if (msg.sender == item.lessor || passport.ownerOf(tokenId) == msg.sender) revert SelfTradeForbidden();

        totalSaleVolumeUsd += item.salePriceUsd;
        uint256 priceAmt = payWithEth ? usdToEth(item.salePriceUsd) : item.salePriceUsd;
        address payToken = _collectPayment(payWithEth, priceAmt);

        passport.setLocked(tokenId, true);
        orderId = nextConsignmentId++;

        consignments[orderId] = ConsignmentOrder({
            orderId: orderId,
            tokenId: tokenId,
            seller: item.lessor,
            buyer: msg.sender,
            paymentToken: payToken,
            price: priceAmt,
            createdAt: uint64(block.timestamp),
            inspectionDeadline: uint64(block.timestamp) + INSPECTION_WINDOW,
            handoverEvidenceCid: "",
            status: SaleStatus.Escrowed
        });

        emit ConsignmentCreated(orderId, tokenId, msg.sender, payToken, priceAmt);
    }

    function confirmConsignmentDelivery(uint256 orderId) external nonReentrant {
        ConsignmentOrder storage order = consignments[orderId];
        if (order.status != SaleStatus.Escrowed) revert InvalidStatus();
        if (msg.sender != order.buyer) {
            if (msg.sender != order.seller) revert UnauthorizedActor();
            if (block.timestamp < order.inspectionDeadline) revert InspectionNotExpired();
        }

        uint256 fee = (order.price * saleFeeBps) / 10000;
        treasuryFees[order.paymentToken] += fee;
        claimable[order.seller][order.paymentToken] += order.price - fee;

        order.status = SaleStatus.Completed;
        completedOrders[order.seller] += 1;
        completedOrders[order.buyer] += 1;

        delete listings[order.tokenId];
        passport.safeTransferFrom(order.seller, order.buyer, order.tokenId);
        passport.setLocked(order.tokenId, false);
        emit ConsignmentCompleted(orderId, order.tokenId, order.buyer, fee);
    }

    function raiseDispute(DisputeTarget target, uint256 orderId, string calldata evidenceCid)
        external
        returns (uint256 disputeId)
    {
        if (target == DisputeTarget.Rental) {
            RentalOrder storage order = rentals[orderId];
            if (order.status != RentalStatus.Active && order.status != RentalStatus.ReturnRequested) revert InvalidStatus();
            if (msg.sender != order.renter && msg.sender != order.lessor) revert UnauthorizedActor();
            order.status = RentalStatus.Disputed;
        } else {
            ConsignmentOrder storage order = consignments[orderId];
            if (order.status != SaleStatus.Escrowed) revert InvalidStatus();
            if (msg.sender != order.buyer && msg.sender != order.seller) revert UnauthorizedActor();
            order.status = SaleStatus.Disputed;
        }

        disputeId = nextDisputeId++;
        disputes[disputeId] = Dispute({
            disputeId: disputeId,
            target: target,
            orderId: orderId,
            initiator: msg.sender,
            evidenceCid: evidenceCid,
            counterEvidenceCid: "",
            resolved: false,
            awardBps: 0,
            resolvedBy: address(0)
        });

        emit DisputeRaised(disputeId, target, orderId, msg.sender, evidenceCid);
    }

    function submitCounterEvidence(uint256 disputeId, string calldata counterEvidenceCid) external {
        Dispute storage d = disputes[disputeId];
        if (d.disputeId == 0 || d.resolved) revert AlreadyResolved();
        if (d.target == DisputeTarget.Rental) {
            RentalOrder storage o = rentals[d.orderId];
            if (msg.sender != o.renter && msg.sender != o.lessor) revert UnauthorizedActor();
        } else {
            ConsignmentOrder storage o = consignments[d.orderId];
            if (msg.sender != o.buyer && msg.sender != o.seller) revert UnauthorizedActor();
        }
        d.counterEvidenceCid = counterEvidenceCid;
        emit CounterEvidenceSubmitted(disputeId, msg.sender, counterEvidenceCid);
    }

    function resolveDispute(uint256 disputeId, uint16 awardToCustomerBps)
        external
        onlyRole(ARBITRATOR_ROLE)
        nonReentrant
    {
        Dispute storage d = disputes[disputeId];
        if (d.disputeId == 0 || d.resolved) revert AlreadyResolved();
        if (awardToCustomerBps > 10000) revert InvalidBps();

        d.resolved = true;
        d.awardBps = awardToCustomerBps;
        d.resolvedBy = msg.sender;

        if (d.target == DisputeTarget.Rental) {
            _settleRentalDispute(d.orderId, awardToCustomerBps);
        } else {
            _settleConsignmentDispute(d.orderId, awardToCustomerBps);
        }

        emit DisputeResolved(disputeId, d.target, d.orderId, awardToCustomerBps, msg.sender);
    }

    function withdraw(address token) external nonReentrant {
        uint256 amount = claimable[msg.sender][token];
        if (amount == 0) revert NothingToWithdraw();
        claimable[msg.sender][token] = 0;
        _payout(token, msg.sender, amount);
        emit Withdrawn(msg.sender, token, amount);
    }

    function setFees(uint16 newRentalBps, uint16 newSaleBps) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (newRentalBps > MAX_FEE_BPS || newSaleBps > MAX_FEE_BPS) revert InvalidBps();
        rentalFeeBps = newRentalBps;
        saleFeeBps = newSaleBps;
        emit FeesUpdated(newRentalBps, newSaleBps);
    }

    function setPriceFeed(address newFeed) external onlyRole(DEFAULT_ADMIN_ROLE) {
        ethUsdFeed = IAggregatorV3(newFeed);
        emit PriceFeedUpdated(newFeed);
    }

    function withdrawTreasury(address token, address to) external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant {
        uint256 amount = treasuryFees[token];
        if (amount == 0) revert NothingToWithdraw();
        treasuryFees[token] = 0;
        _payout(token, to, amount);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    function _settleRentalDispute(uint256 orderId, uint16 awardToRenterBps) internal {
        RentalOrder storage order = rentals[orderId];
        uint256 fee = (order.rentAmount * rentalFeeBps) / 10000;
        uint256 toRenter = (order.depositAmount * awardToRenterBps) / 10000;
        uint256 toLessor = (order.rentAmount - fee) + (order.depositAmount - toRenter);

        treasuryFees[order.paymentToken] += fee;
        if (toRenter > 0) claimable[order.renter][order.paymentToken] += toRenter;
        if (toLessor > 0) claimable[order.lessor][order.paymentToken] += toLessor;

        if (awardToRenterBps >= 5000) disputesLost[order.lessor] += 1;
        else disputesLost[order.renter] += 1;

        order.status = RentalStatus.Completed;
        passport.setUser(order.tokenId, address(0), 0);
        passport.setLocked(order.tokenId, false);
    }

    function _settleConsignmentDispute(uint256 orderId, uint16 awardToBuyerBps) internal {
        ConsignmentOrder storage order = consignments[orderId];
        if (awardToBuyerBps >= 5000) {
            uint256 toBuyer = (order.price * awardToBuyerBps) / 10000;
            uint256 toSeller = order.price - toBuyer;
            if (toBuyer > 0) claimable[order.buyer][order.paymentToken] += toBuyer;
            if (toSeller > 0) claimable[order.seller][order.paymentToken] += toSeller;
            order.status = SaleStatus.Refunded;
            disputesLost[order.seller] += 1;
            passport.setLocked(order.tokenId, false);
        } else {
            uint256 fee = (order.price * saleFeeBps) / 10000;
            uint256 net = order.price - fee;
            uint256 buyerShare = (net * awardToBuyerBps) / 10000;
            treasuryFees[order.paymentToken] += fee;
            if (buyerShare > 0) claimable[order.buyer][order.paymentToken] += buyerShare;
            claimable[order.seller][order.paymentToken] += net - buyerShare;
            order.status = SaleStatus.Completed;
            disputesLost[order.buyer] += 1;
            delete listings[order.tokenId];
            passport.safeTransferFrom(order.seller, order.buyer, order.tokenId);
            passport.setLocked(order.tokenId, false);
        }
    }

    function _collectPayment(bool payWithEth, uint256 requiredAmt) internal returns (address payToken) {
        if (payWithEth) {
            if (msg.value < requiredAmt) revert InvalidPayment();
            if (msg.value > requiredAmt) {
                (bool refunded, ) = payable(msg.sender).call{value: msg.value - requiredAmt}("");
                if (!refunded) revert EthTransferFailed();
            }
            return address(0);
        }
        if (msg.value != 0) revert InvalidPayment();
        vusd.safeTransferFrom(msg.sender, address(this), requiredAmt);
        return address(vusd);
    }

    function _payout(address token, address to, uint256 amount) internal {
        if (token == address(0)) {
            (bool ok, ) = payable(to).call{value: amount}("");
            if (!ok) revert EthTransferFailed();
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }
}
