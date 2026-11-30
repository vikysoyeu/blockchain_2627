// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {IERC4907} from "../interfaces/IERC4907.sol";

contract DevicePassport is ERC721, ERC721Enumerable, ERC721URIStorage, AccessControl, IERC4907 {
    bytes32 public constant INSPECTOR_ROLE = keccak256("INSPECTOR_ROLE");
    bytes32 public constant ESCROW_ROLE = keccak256("ESCROW_ROLE");

    enum VerificationStatus {
        Pending,
        Verified,
        Rejected
    }

    struct DeviceMeta {
        bytes32 serialHash;
        VerificationStatus status;
        string category;
        string inspectionReportCid;
        uint64 registeredAt;
    }

    struct UserInfo {
        address user;
        uint64 expires;
    }

    uint256 private _nextTokenId;
    mapping(uint256 => DeviceMeta) public devices;
    mapping(bytes32 => bool) public serialUsed;
    mapping(uint256 => bool) public locked;
    mapping(uint256 => UserInfo) private _users;

    event DeviceRegistered(uint256 indexed tokenId, address indexed owner, bytes32 indexed serialHash, string category, string uri);
    event DeviceVerified(uint256 indexed tokenId, address indexed inspector, string reportCid);
    event DeviceRejected(uint256 indexed tokenId, address indexed inspector, string reasonCid);
    event DeviceLockChanged(uint256 indexed tokenId, bool locked);

    error SerialAlreadyRegistered();
    error InvalidSerial();
    error DeviceLocked();
    error NotAuthorizedForUser();
    error DeviceNotFound();

    constructor(address admin) ERC721("VoltVault Device Passport", "VVDP") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function registerDevice(
        bytes32 serialHash,
        string calldata category,
        string calldata uri
    ) external returns (uint256 tokenId) {
        if (serialHash == bytes32(0)) revert InvalidSerial();
        if (serialUsed[serialHash]) revert SerialAlreadyRegistered();

        serialUsed[serialHash] = true;
        tokenId = _nextTokenId++;

        _safeMint(msg.sender, tokenId);
        _setTokenURI(tokenId, uri);

        devices[tokenId] = DeviceMeta({
            serialHash: serialHash,
            status: VerificationStatus.Pending,
            category: category,
            inspectionReportCid: "",
            registeredAt: uint64(block.timestamp)
        });

        emit DeviceRegistered(tokenId, msg.sender, serialHash, category, uri);
    }

    function verifyDevice(uint256 tokenId, string calldata reportCid) external onlyRole(INSPECTOR_ROLE) {
        if (_ownerOf(tokenId) == address(0)) revert DeviceNotFound();
        devices[tokenId].status = VerificationStatus.Verified;
        devices[tokenId].inspectionReportCid = reportCid;
        emit DeviceVerified(tokenId, msg.sender, reportCid);
    }

    function rejectDevice(uint256 tokenId, string calldata reasonCid) external onlyRole(INSPECTOR_ROLE) {
        if (_ownerOf(tokenId) == address(0)) revert DeviceNotFound();
        devices[tokenId].status = VerificationStatus.Rejected;
        devices[tokenId].inspectionReportCid = reasonCid;
        emit DeviceRejected(tokenId, msg.sender, reasonCid);
    }

    function setLocked(uint256 tokenId, bool isLocked) external onlyRole(ESCROW_ROLE) {
        if (_ownerOf(tokenId) == address(0)) revert DeviceNotFound();
        locked[tokenId] = isLocked;
        emit DeviceLockChanged(tokenId, isLocked);
    }

    function setUser(uint256 tokenId, address user, uint64 expires) external override {
        address owner = ownerOf(tokenId);
        if (!hasRole(ESCROW_ROLE, msg.sender) && !_isAuthorized(owner, msg.sender, tokenId)) {
            revert NotAuthorizedForUser();
        }
        _users[tokenId] = UserInfo({user: user, expires: expires});
        emit UpdateUser(tokenId, user, expires);
    }

    function userOf(uint256 tokenId) external view override returns (address) {
        if (uint256(_users[tokenId].expires) >= block.timestamp) {
            return _users[tokenId].user;
        }
        return address(0);
    }

    function userExpires(uint256 tokenId) external view override returns (uint256) {
        return _users[tokenId].expires;
    }

    function getDevice(uint256 tokenId) external view returns (DeviceMeta memory) {
        if (_ownerOf(tokenId) == address(0)) revert DeviceNotFound();
        return devices[tokenId];
    }

    function isVerified(uint256 tokenId) external view returns (bool) {
        return _ownerOf(tokenId) != address(0) && devices[tokenId].status == VerificationStatus.Verified;
    }

    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable, ERC721URIStorage, AccessControl)
        returns (bool)
    {
        return interfaceId == type(IERC4907).interfaceId || super.supportsInterface(interfaceId);
    }

    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address from)
    {
        if (locked[tokenId] && !hasRole(ESCROW_ROLE, msg.sender)) {
            revert DeviceLocked();
        }
        from = super._update(to, tokenId, auth);
        if (from != to && from != address(0)) {
            delete _users[tokenId];
            emit UpdateUser(tokenId, address(0), 0);
        }
    }

    function _increaseBalance(address account, uint128 value) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }
}
