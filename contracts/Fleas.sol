// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// Everything the art contract needs to know about a flea.
struct Look {
    uint256 id;
    bytes32 nick;
    uint32 dna;
    uint64 wears;
    uint16 col;
    uint32 num;
    uint32 jumps;
    uint32 rides;
}

/// Numbers set once at launch. Nobody can change them later.
struct Rules {
    uint256 wait; // seconds between jumps
    uint256 price; // price of a flea in wei
    uint256 maxSold; // how many fleas are for sale
    uint256 maxGifted; // how many more can hatch for free
}

interface IFleaArt {
    function tokenURI(Look calldata flea) external view returns (string memory);
}

/// @title Fleas: NFTs that live on other people's NFTs.
/// @notice The contract only remembers where a flea sits and what it wears.
/// It never moves anyone's NFT and never asks for approvals: it only asks a collection who owns an NFT.
contract Fleas is ERC721, Ownable {
    struct Flea {
        bytes32 nick;
        address host; // who owned the NFT when the flea landed on it
        uint16 col; // index of the collection in the list
        uint32 num; // token number in that collection
        uint40 movedAt;
        uint64 wears; // one bit per item
        uint32 jumps;
        uint32 rides;
        uint32 dna;
    }

    /// One line of the diary. Fits exactly one storage slot.
    struct Step {
        address host;
        uint16 col;
        uint32 num;
        uint40 at;
        uint8 kind; // BORN, JUMP or RIDE, plus ITEM if the flea got one
    }

    /// For the site: a whole flea in one request.
    struct Card {
        uint256 id;
        address owner;
        address host; // who owns the NFT right now, zero if it was burned
        bytes32 nick;
        uint256 dna;
        uint256 col;
        uint256 num;
        uint256 wears;
        uint256 jumps;
        uint256 rides;
        uint256 readyAt;
    }

    struct Info {
        uint256 time;
        uint256 wait;
        uint256 price;
        uint256 collections;
        uint256 total;
        uint256 sold;
        uint256 maxSold;
        uint256 gifted;
        uint256 maxGifted;
        uint256 canHatchFree; // 1 if a flea has visited this wallet and the gift is still there
        uint256 closed; // 1 if this wallet keeps fleas out
    }

    error NotYourFlea();
    error TooEarly();
    error TooFar();
    error SamePlace();
    error NobodyThere();
    error NotWelcome();
    error SoldOut();
    error WrongPrice();
    error NoGift();
    error BadNick();
    error BadCollection();

    event Moved(uint256 indexed flea, address indexed host, uint16 col, uint32 num, uint8 kind);
    event CollectionAdded(uint16 indexed col, address collection);
    event DoorChanged(address indexed wallet, bool closed);
    event MetadataUpdate(uint256 _tokenId); // ERC-4906: marketplaces refresh the picture

    uint8 public constant JUMP = 0;
    uint8 public constant ITEM = 1;
    uint8 public constant RIDE = 2;
    uint8 public constant BORN = 4;

    /// How far apart two neighbours can be: collections have gaps where NFTs were burned.
    uint32 public constant GAP = 10;
    address private constant DEAD = 0x000000000000000000000000000000000000dEaD;

    uint256 public immutable wait;
    uint256 public immutable price;
    uint256 public immutable maxSold;
    uint256 public immutable maxGifted;

    IFleaArt public art;
    address[] public collections;
    uint256 public sold;
    uint256 public gifted;

    mapping(uint256 id => Flea) private _fleas;
    mapping(uint256 id => Step[]) private _trail;
    mapping(uint256 id => mapping(address wallet => bool)) public dressedAt; // this owner has already given this flea an item
    mapping(address wallet => bool) public visited; // someone else's flea has jumped here
    mapping(address wallet => bool) public tookGift;
    mapping(address wallet => bool) public closed; // this wallet keeps fleas out

    constructor(
        string memory name_,
        string memory symbol_,
        address keeper,
        IFleaArt art_,
        address[] memory list,
        Rules memory r
    ) ERC721(name_, symbol_) Ownable(keeper) {
        art = art_;
        wait = r.wait;
        price = r.price;
        maxSold = r.maxSold;
        maxGifted = r.maxGifted;
        for (uint256 i; i < list.length; ++i) _addCollection(list[i]);
    }

    // ---------------------------------------------------------------- the game

    /// Hatch a flea on any NFT from the listed collections.
    function hatch(bytes32 nick, uint16 col, uint32 num) external payable returns (uint256 id) {
        if (sold == maxSold) revert SoldOut();
        if (msg.value != price) revert WrongPrice();
        ++sold;
        id = _hatch(nick, col, num);
    }

    /// If someone else's flea has jumped onto your NFT, you can hatch your own flea once for free.
    function hatchFree(bytes32 nick, uint16 col, uint32 num) external returns (uint256 id) {
        if (!visited[msg.sender] || tookGift[msg.sender]) revert NoGift();
        if (gifted == maxGifted) revert SoldOut();
        tookGift[msg.sender] = true;
        ++gifted;
        id = _hatch(nick, col, num);
    }

    /// Jump to the next number of the same collection or to any NFT in the same wallet.
    function jump(uint256 id, uint16 col, uint32 num) external {
        if (ownerOf(id) != msg.sender) revert NotYourFlea();
        Flea storage f = _fleas[id];
        if (block.timestamp < f.movedAt + wait) revert TooEarly();
        if (col == f.col && num == f.num) revert SamePlace();

        address from = hostOf(f.col, f.num);
        address to = hostOf(col, num);
        if (to == address(0)) revert NobodyThere();
        if (closed[to]) revert NotWelcome();
        if (from != to && !(col == f.col && isNext(col, f.num, num))) revert TooFar();

        // The NFT was sold while the flea sat on it: the flea has moved to the new owner for free.
        if (from != f.host && from != address(0) && !closed[from]) {
            ++f.rides;
            _arrive(id, f, from, RIDE);
        }

        f.col = col;
        f.num = num;
        f.movedAt = uint40(block.timestamp);
        ++f.jumps;
        if (to != msg.sender) visited[to] = true;
        _arrive(id, f, to, JUMP);
        emit MetadataUpdate(id);
    }

    /// Keep fleas off your NFTs. The ones already there disappear from the site and cannot come back.
    function setClosed(bool on) external {
        closed[msg.sender] = on;
        emit DoorChanged(msg.sender, on);
    }

    // ---------------------------------------------------------------- views

    /// Who owns the NFT now. Zero if it does not exist, was burned, or the collection is not listed.
    function hostOf(uint16 col, uint32 num) public view returns (address host) {
        if (col >= collections.length) return address(0);
        (bool ok, bytes memory out) = collections[col].staticcall(abi.encodeWithSignature("ownerOf(uint256)", uint256(num)));
        if (ok && out.length >= 32) host = address(uint160(uint256(bytes32(out))));
        if (host == DEAD) host = address(0);
    }

    /// Are two numbers neighbours. Burned NFTs and wallets closed to fleas do not count as being in between.
    function isNext(uint16 col, uint32 a, uint32 b) public view returns (bool) {
        (uint32 lo, uint32 hi) = a < b ? (a, b) : (b, a);
        if (lo == hi || hi - lo > GAP) return false;
        for (uint32 i = lo + 1; i < hi; ++i) {
            address host = hostOf(col, i);
            if (host != address(0) && !closed[host]) return false;
        }
        return true;
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        Flea storage f = _fleas[id];
        return art.tokenURI(Look(id, f.nick, f.dna, f.wears, f.col, f.num, f.jumps, f.rides));
    }

    function total() public view returns (uint256) {
        return sold + gifted;
    }

    function trailOf(uint256 id) external view returns (Step[] memory) {
        return _trail[id];
    }

    function allCollections() external view returns (address[] memory) {
        return collections;
    }

    function info(address wallet) external view returns (Info memory) {
        bool gift = visited[wallet] && !tookGift[wallet] && gifted < maxGifted;
        return Info(
            block.timestamp, wait, price, collections.length, total(), sold, maxSold, gifted, maxGifted, gift ? 1 : 0, closed[wallet] ? 1 : 0
        );
    }

    /// Which of these wallets keep fleas out.
    function doors(address[] calldata list) external view returns (bool[] memory shut) {
        shut = new bool[](list.length);
        for (uint256 i; i < list.length; ++i) shut[i] = closed[list[i]];
    }

    /// Fleas starting from number first, at most count of them.
    function cards(uint256 first, uint256 count) external view returns (Card[] memory list) {
        uint256 last = first + count > total() + 1 ? total() + 1 : first + count;
        list = new Card[](last > first ? last - first : 0);
        for (uint256 i; i < list.length; ++i) list[i] = _card(first + i);
    }

    /// Owners of count NFTs in a row starting from number first, collection after collection.
    function quilt(uint32 first, uint32 count) external view returns (address[] memory hosts) {
        hosts = new address[](collections.length * count);
        for (uint256 i; i < hosts.length; ++i) hosts[i] = hostOf(uint16(i / count), first + uint32(i % count));
    }

    function supportsInterface(bytes4 id) public view override returns (bool) {
        return id == 0x49064906 || super.supportsInterface(id);
    }

    // ---------------------------------------------------------------- housekeeping

    /// Add a collection fleas can live on. It cannot be removed later, so add only the ones you trust.
    function addCollection(address collection) external onlyOwner {
        _addCollection(collection);
    }

    /// Switch the art contract, for example when new collections bring new items.
    function setArt(IFleaArt art_) external onlyOwner {
        art = art_;
    }

    function withdraw() external onlyOwner {
        (bool ok,) = msg.sender.call{value: address(this).balance}("");
        require(ok);
    }

    // ---------------------------------------------------------------- internals

    function _hatch(bytes32 nick, uint16 col, uint32 num) private returns (uint256 id) {
        _checkNick(nick);
        address host = hostOf(col, num);
        if (host == address(0)) revert NobodyThere();
        if (closed[host]) revert NotWelcome();
        id = total();
        Flea storage f = _fleas[id];
        f.nick = nick;
        f.dna = uint32(uint256(keccak256(abi.encode(block.prevrandao, block.number, msg.sender, id))));
        f.col = col;
        f.num = num;
        f.movedAt = uint40(block.timestamp);
        _mint(msg.sender, id);
        _arrive(id, f, host, BORN);
    }

    /// The flea is at this host now. A new collection gives an item, but every host gives only one.
    function _arrive(uint256 id, Flea storage f, address host, uint8 kind) private {
        uint64 bit = uint64(1) << f.col;
        if (f.wears & bit == 0 && !dressedAt[id][host]) {
            f.wears |= bit;
            dressedAt[id][host] = true;
            kind |= ITEM;
        }
        f.host = host;
        _trail[id].push(Step(host, f.col, f.num, uint40(block.timestamp), kind));
        emit Moved(id, host, f.col, f.num, kind);
    }

    function _card(uint256 id) private view returns (Card memory) {
        Flea storage f = _fleas[id];
        return Card(id, ownerOf(id), hostOf(f.col, f.num), f.nick, f.dna, f.col, f.num, f.wears, f.jumps, f.rides, f.movedAt + wait);
    }

    function _addCollection(address c) private {
        uint256 n = collections.length;
        if (c.code.length == 0 || n == 64) revert BadCollection();
        for (uint256 i; i < n; ++i) if (collections[i] == c) revert BadCollection();
        collections.push(c);
        emit CollectionAdded(uint16(n), c);
    }

    /// A name is 1 to 14 characters, without the ones that would break the picture or the metadata.
    function _checkNick(bytes32 nick) private pure {
        uint256 signs;
        bool end;
        for (uint256 i; i < 32; ++i) {
            bytes1 c = nick[i];
            if (c == 0) {
                end = true;
                continue;
            }
            if (end || c < 0x20 || c == 0x7f || c == '"' || c == "\\" || c == "<" || c == ">" || c == "&") revert BadNick();
            if (c & 0xc0 != 0x80) ++signs;
        }
        if (signs == 0 || signs > 14) revert BadNick();
    }
}
