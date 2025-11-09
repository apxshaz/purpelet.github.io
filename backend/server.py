from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
import random


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('JWT_SECRET', 'blacket-secret-key-change-in-production')
ALGORITHM = "HS256"

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ==================== Models ====================

class UserRegister(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    currency: int = 1000
    packs_opened: int = 0
    level: int = 1
    xp: int = 0
    profile_picture_item_id: Optional[str] = None
    last_daily_claim: Optional[datetime] = None
    chat_message_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Item(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    rarity: str
    emoji: str
    description: str

class InventoryItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    item_id: str
    quantity: int = 1
    first_obtained_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PackType(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    theme: str
    cost: int
    emoji: str
    description: str
    rarity_odds: Dict[str, int]  # e.g., {"Common": 40, "Uncommon": 30, "Rare": 20, "Epic": 8, "Legendary": 2}

class PackOpenResult(BaseModel):
    items: List[dict]
    new_currency: int
    xp_gained: int
    new_xp: int
    new_level: int

class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    username: str
    profile_picture: Optional[dict] = None
    message: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChatSend(BaseModel):
    message: str

class BazaarListing(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    seller_id: str
    seller_username: str
    item_id: str
    item: dict
    price: int
    listed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BazaarCreate(BaseModel):
    item_id: str
    price: int

class TradeRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sender_id: str
    sender_username: str
    receiver_id: str
    receiver_username: str
    sender_items: List[str] = []
    sender_tokens: int = 0
    receiver_items: List[str] = []
    receiver_tokens: int = 0
    status: str = "pending"  # pending, accepted, declined
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TradeCreate(BaseModel):
    receiver_username: str
    sender_items: List[str] = []
    sender_tokens: int = 0
    receiver_items: List[str] = []
    receiver_tokens: int = 0

class ProfileUpdate(BaseModel):
    profile_picture_item_id: Optional[str] = None


# ==================== Authentication ====================

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ==================== Helper Functions ====================

def calculate_level(xp: int) -> int:
    """Calculate level from XP"""
    return (xp // 100) + 1

def get_random_item_by_rarity(items_by_rarity: dict, rarity_odds: dict) -> dict:
    """Select a random item based on custom rarity odds"""
    roll = random.randint(1, 100)
    cumulative = 0
    
    for rarity, odds in rarity_odds.items():
        cumulative += odds
        if roll <= cumulative:
            if items_by_rarity.get(rarity):
                return random.choice(items_by_rarity[rarity])
    
    # Fallback to common
    return random.choice(items_by_rarity.get("Common", []))


# ==================== Routes ====================

@api_router.post("/auth/register")
async def register(user_data: UserRegister):
    # Check if username exists
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    # Create new user
    user = User(username=user_data.username)
    user_dict = user.model_dump()
    user_dict['password_hash'] = hash_password(user_data.password)
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    # Create token
    token = create_access_token({"user_id": user.id})
    
    return {
        "token": token,
        "user": {
            "id": user.id,
            "username": user.username,
            "currency": user.currency,
            "level": user.level,
            "xp": user.xp
        }
    }

@api_router.post("/auth/login")
async def login(user_data: UserLogin):
    # Find user
    user = await db.users.find_one({"username": user_data.username})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Verify password
    if not verify_password(user_data.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Create token
    token = create_access_token({"user_id": user['id']})
    
    return {
        "token": token,
        "user": {
            "id": user['id'],
            "username": user['username'],
            "currency": user['currency'],
            "level": user.get('level', 1),
            "xp": user.get('xp', 0)
        }
    }

@api_router.get("/user/profile")
async def get_profile(current_user: dict = Depends(get_current_user)):
    # Get profile picture item if set
    profile_pic = None
    if current_user.get('profile_picture_item_id'):
        profile_pic = await db.items.find_one(
            {"id": current_user['profile_picture_item_id']},
            {"_id": 0}
        )
    
    return {
        **current_user,
        "profile_picture": profile_pic
    }

@api_router.put("/user/profile")
async def update_profile(profile_data: ProfileUpdate, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Verify user owns the item
    if profile_data.profile_picture_item_id:
        inventory_item = await db.inventory.find_one({
            "user_id": user_id,
            "item_id": profile_data.profile_picture_item_id
        })
        if not inventory_item:
            raise HTTPException(status_code=400, detail="You don't own this item")
    
    # Update profile
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"profile_picture_item_id": profile_data.profile_picture_item_id}}
    )
    
    return {"message": "Profile updated successfully"}

@api_router.post("/daily-reward")
async def claim_daily_reward(current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    last_claim = current_user.get('last_daily_claim')
    
    # Check if 24 hours have passed
    if last_claim:
        if isinstance(last_claim, str):
            last_claim = datetime.fromisoformat(last_claim)
        time_since_claim = datetime.now(timezone.utc) - last_claim.replace(tzinfo=timezone.utc)
        if time_since_claim < timedelta(hours=24):
            remaining = timedelta(hours=24) - time_since_claim
            raise HTTPException(
                status_code=400, 
                detail=f"Daily reward already claimed. Try again in {remaining.seconds // 3600}h {(remaining.seconds % 3600) // 60}m"
            )
    
    # Weighted random reward: 250 (40%), 500 (30%), 750 (20%), 1000 (10%)
    roll = random.randint(1, 100)
    if roll <= 10:
        reward = 1000
    elif roll <= 30:
        reward = 750
    elif roll <= 60:
        reward = 500
    else:
        reward = 250
    
    # Update user
    new_currency = current_user['currency'] + reward
    now = datetime.now(timezone.utc)
    
    await db.users.update_one(
        {"id": user_id},
        {
            "$set": {
                "currency": new_currency,
                "last_daily_claim": now.isoformat()
            }
        }
    )
    
    return {
        "reward": reward,
        "new_currency": new_currency,
        "next_claim": (now + timedelta(hours=24)).isoformat()
    }

@api_router.post("/chat/send")
async def send_chat_message(chat_data: ChatSend, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    username = current_user['username']
    
    # Get profile picture
    profile_pic = None
    if current_user.get('profile_picture_item_id'):
        profile_pic = await db.items.find_one(
            {"id": current_user['profile_picture_item_id']},
            {"_id": 0}
        )
    
    # Create chat message
    message = ChatMessage(
        user_id=user_id,
        username=username,
        profile_picture=profile_pic,
        message=chat_data.message
    )
    
    msg_dict = message.model_dump()
    msg_dict['timestamp'] = msg_dict['timestamp'].isoformat()
    
    await db.chat_messages.insert_one(msg_dict)
    
    # Award XP and tokens for chatting
    chat_count = current_user.get('chat_message_count', 0) + 1
    xp_gain = 10
    token_bonus = 5 if chat_count % 5 == 0 else 0
    
    new_xp = current_user.get('xp', 0) + xp_gain
    new_level = calculate_level(new_xp)
    new_currency = current_user['currency'] + token_bonus
    
    await db.users.update_one(
        {"id": user_id},
        {
            "$set": {
                "chat_message_count": chat_count,
                "xp": new_xp,
                "level": new_level,
                "currency": new_currency
            }
        }
    )
    
    return {
        "message": message,
        "xp_gained": xp_gain,
        "token_bonus": token_bonus,
        "new_xp": new_xp,
        "new_level": new_level,
        "new_currency": new_currency
    }

@api_router.get("/chat/messages")
async def get_chat_messages():
    """Get last 100 chat messages"""
    messages = await db.chat_messages.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(100)
    
    # Reverse to show oldest first
    messages.reverse()
    
    return messages

@api_router.get("/packs/types")
async def get_pack_types():
    """Get all pack types"""
    pack_types = await db.pack_types.find({}, {"_id": 0}).to_list(100)
    return pack_types

@api_router.post("/packs/open/{pack_type_id}")
async def open_pack(pack_type_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    current_currency = current_user['currency']
    
    # Get pack type
    pack_type = await db.pack_types.find_one({"id": pack_type_id})
    if not pack_type:
        raise HTTPException(status_code=404, detail="Pack type not found")
    
    pack_cost = pack_type['cost']
    
    # Check if user has enough currency
    if current_currency < pack_cost:
        raise HTTPException(status_code=400, detail="Not enough currency")
    
    # Get all items grouped by rarity
    all_items = await db.items.find({}, {"_id": 0}).to_list(1000)
    items_by_rarity = {}
    for item in all_items:
        rarity = item['rarity']
        if rarity not in items_by_rarity:
            items_by_rarity[rarity] = []
        items_by_rarity[rarity].append(item)
    
    # Open pack - get random items
    items_per_pack = 3
    obtained_items = []
    xp_from_items = 0
    
    for _ in range(items_per_pack):
        item = get_random_item_by_rarity(items_by_rarity, pack_type['rarity_odds'])
        obtained_items.append(item)
        xp_from_items += 25  # 25 XP per item
        
        # Add to inventory
        existing_inventory = await db.inventory.find_one({
            "user_id": user_id,
            "item_id": item['id']
        })
        
        if existing_inventory:
            await db.inventory.update_one(
                {"user_id": user_id, "item_id": item['id']},
                {"$inc": {"quantity": 1}}
            )
        else:
            inventory_item = InventoryItem(user_id=user_id, item_id=item['id'])
            inv_dict = inventory_item.model_dump()
            inv_dict['first_obtained_at'] = inv_dict['first_obtained_at'].isoformat()
            await db.inventory.insert_one(inv_dict)
    
    # Award XP: 50 for opening pack + 25 per item
    total_xp_gain = 50 + xp_from_items
    new_xp = current_user.get('xp', 0) + total_xp_gain
    new_level = calculate_level(new_xp)
    
    # Deduct currency and increment packs opened
    new_currency = current_currency - pack_cost
    await db.users.update_one(
        {"id": user_id},
        {
            "$set": {
                "currency": new_currency,
                "xp": new_xp,
                "level": new_level
            },
            "$inc": {"packs_opened": 1}
        }
    )
    
    return PackOpenResult(
        items=obtained_items,
        new_currency=new_currency,
        xp_gained=total_xp_gain,
        new_xp=new_xp,
        new_level=new_level
    )

@api_router.get("/inventory")
async def get_inventory(current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Get all inventory items
    inventory = await db.inventory.find({"user_id": user_id}, {"_id": 0}).to_list(1000)
    
    # Get item details for each inventory item
    result = []
    for inv_item in inventory:
        item = await db.items.find_one({"id": inv_item['item_id']}, {"_id": 0})
        if item:
            result.append({
                **item,
                "quantity": inv_item['quantity'],
                "first_obtained_at": inv_item['first_obtained_at']
            })
    
    # Sort by rarity order
    rarity_order = {"Legendary": 0, "Epic": 1, "Rare": 2, "Uncommon": 3, "Common": 4}
    result.sort(key=lambda x: rarity_order.get(x['rarity'], 5))
    
    return result

@api_router.get("/bazaar/listings")
async def get_bazaar_listings():
    """Get all active bazaar listings"""
    listings = await db.bazaar_listings.find({}, {"_id": 0}).to_list(1000)
    return listings

@api_router.post("/bazaar/list")
async def create_bazaar_listing(listing_data: BazaarCreate, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    username = current_user['username']
    
    # Check if user owns the item
    inventory_item = await db.inventory.find_one({
        "user_id": user_id,
        "item_id": listing_data.item_id
    })
    
    if not inventory_item or inventory_item['quantity'] < 1:
        raise HTTPException(status_code=400, detail="You don't own this item")
    
    # Get item details
    item = await db.items.find_one({"id": listing_data.item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    # Remove item from inventory
    if inventory_item['quantity'] > 1:
        await db.inventory.update_one(
            {"user_id": user_id, "item_id": listing_data.item_id},
            {"$inc": {"quantity": -1}}
        )
    else:
        await db.inventory.delete_one({"user_id": user_id, "item_id": listing_data.item_id})
    
    # Create listing
    listing = BazaarListing(
        seller_id=user_id,
        seller_username=username,
        item_id=listing_data.item_id,
        item=item,
        price=listing_data.price
    )
    
    listing_dict = listing.model_dump()
    listing_dict['listed_at'] = listing_dict['listed_at'].isoformat()
    
    await db.bazaar_listings.insert_one(listing_dict)
    
    return {"message": "Item listed successfully", "listing": listing}

@api_router.post("/bazaar/buy/{listing_id}")
async def buy_bazaar_listing(listing_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Get listing
    listing = await db.bazaar_listings.find_one({"id": listing_id})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    # Can't buy your own listing
    if listing['seller_id'] == user_id:
        raise HTTPException(status_code=400, detail="Cannot buy your own listing")
    
    # Check if buyer has enough currency
    if current_user['currency'] < listing['price']:
        raise HTTPException(status_code=400, detail="Not enough currency")
    
    # Transfer currency
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"currency": -listing['price']}}
    )
    
    await db.users.update_one(
        {"id": listing['seller_id']},
        {"$inc": {"currency": listing['price']}}
    )
    
    # Add item to buyer's inventory
    existing_inventory = await db.inventory.find_one({
        "user_id": user_id,
        "item_id": listing['item_id']
    })
    
    if existing_inventory:
        await db.inventory.update_one(
            {"user_id": user_id, "item_id": listing['item_id']},
            {"$inc": {"quantity": 1}}
        )
    else:
        inventory_item = InventoryItem(user_id=user_id, item_id=listing['item_id'])
        inv_dict = inventory_item.model_dump()
        inv_dict['first_obtained_at'] = inv_dict['first_obtained_at'].isoformat()
        await db.inventory.insert_one(inv_dict)
    
    # Remove listing
    await db.bazaar_listings.delete_one({"id": listing_id})
    
    return {"message": "Purchase successful", "new_currency": current_user['currency'] - listing['price']}

@api_router.delete("/bazaar/listing/{listing_id}")
async def cancel_bazaar_listing(listing_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Get listing
    listing = await db.bazaar_listings.find_one({"id": listing_id})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    # Check ownership
    if listing['seller_id'] != user_id:
        raise HTTPException(status_code=403, detail="Not your listing")
    
    # Return item to inventory
    existing_inventory = await db.inventory.find_one({
        "user_id": user_id,
        "item_id": listing['item_id']
    })
    
    if existing_inventory:
        await db.inventory.update_one(
            {"user_id": user_id, "item_id": listing['item_id']},
            {"$inc": {"quantity": 1}}
        )
    else:
        inventory_item = InventoryItem(user_id=user_id, item_id=listing['item_id'])
        inv_dict = inventory_item.model_dump()
        inv_dict['first_obtained_at'] = inv_dict['first_obtained_at'].isoformat()
        await db.inventory.insert_one(inv_dict)
    
    # Remove listing
    await db.bazaar_listings.delete_one({"id": listing_id})
    
    return {"message": "Listing cancelled"}

@api_router.get("/trades")
async def get_trades(current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Get trades where user is sender or receiver
    trades = await db.trade_requests.find({
        "$or": [
            {"sender_id": user_id},
            {"receiver_id": user_id}
        ]
    }, {"_id": 0}).to_list(100)
    
    return trades

@api_router.post("/trades/create")
async def create_trade(trade_data: TradeCreate, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    username = current_user['username']
    
    # Find receiver
    receiver = await db.users.find_one({"username": trade_data.receiver_username})
    if not receiver:
        raise HTTPException(status_code=404, detail="User not found")
    
    if receiver['id'] == user_id:
        raise HTTPException(status_code=400, detail="Cannot trade with yourself")
    
    # Verify sender owns items and has tokens
    for item_id in trade_data.sender_items:
        inv_item = await db.inventory.find_one({"user_id": user_id, "item_id": item_id})
        if not inv_item or inv_item['quantity'] < 1:
            raise HTTPException(status_code=400, detail=f"You don't own item {item_id}")
    
    if trade_data.sender_tokens > current_user['currency']:
        raise HTTPException(status_code=400, detail="Not enough tokens")
    
    # Create trade request
    trade = TradeRequest(
        sender_id=user_id,
        sender_username=username,
        receiver_id=receiver['id'],
        receiver_username=receiver['username'],
        sender_items=trade_data.sender_items,
        sender_tokens=trade_data.sender_tokens,
        receiver_items=trade_data.receiver_items,
        receiver_tokens=trade_data.receiver_tokens
    )
    
    trade_dict = trade.model_dump()
    trade_dict['created_at'] = trade_dict['created_at'].isoformat()
    
    await db.trade_requests.insert_one(trade_dict)
    
    return {"message": "Trade request sent", "trade": trade}

@api_router.put("/trades/{trade_id}/accept")
async def accept_trade(trade_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Get trade
    trade = await db.trade_requests.find_one({"id": trade_id})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    # Must be receiver
    if trade['receiver_id'] != user_id:
        raise HTTPException(status_code=403, detail="Not your trade to accept")
    
    if trade['status'] != "pending":
        raise HTTPException(status_code=400, detail="Trade already processed")
    
    # Verify both parties still have the items and tokens
    sender_id = trade['sender_id']
    receiver_id = trade['receiver_id']
    
    # Check sender items
    for item_id in trade['sender_items']:
        inv = await db.inventory.find_one({"user_id": sender_id, "item_id": item_id})
        if not inv or inv['quantity'] < 1:
            raise HTTPException(status_code=400, detail="Sender no longer has required items")
    
    # Check receiver items
    for item_id in trade['receiver_items']:
        inv = await db.inventory.find_one({"user_id": receiver_id, "item_id": item_id})
        if not inv or inv['quantity'] < 1:
            raise HTTPException(status_code=400, detail="You no longer have required items")
    
    # Check tokens
    sender = await db.users.find_one({"id": sender_id})
    receiver_user = await db.users.find_one({"id": receiver_id})
    
    if sender['currency'] < trade['sender_tokens']:
        raise HTTPException(status_code=400, detail="Sender doesn't have enough tokens")
    
    if receiver_user['currency'] < trade['receiver_tokens']:
        raise HTTPException(status_code=400, detail="You don't have enough tokens")
    
    # Execute trade
    # Transfer items from sender to receiver
    for item_id in trade['sender_items']:
        # Remove from sender
        sender_inv = await db.inventory.find_one({"user_id": sender_id, "item_id": item_id})
        if sender_inv['quantity'] > 1:
            await db.inventory.update_one(
                {"user_id": sender_id, "item_id": item_id},
                {"$inc": {"quantity": -1}}
            )
        else:
            await db.inventory.delete_one({"user_id": sender_id, "item_id": item_id})
        
        # Add to receiver
        receiver_inv = await db.inventory.find_one({"user_id": receiver_id, "item_id": item_id})
        if receiver_inv:
            await db.inventory.update_one(
                {"user_id": receiver_id, "item_id": item_id},
                {"$inc": {"quantity": 1}}
            )
        else:
            inv_item = InventoryItem(user_id=receiver_id, item_id=item_id)
            inv_dict = inv_item.model_dump()
            inv_dict['first_obtained_at'] = inv_dict['first_obtained_at'].isoformat()
            await db.inventory.insert_one(inv_dict)
    
    # Transfer items from receiver to sender
    for item_id in trade['receiver_items']:
        # Remove from receiver
        receiver_inv = await db.inventory.find_one({"user_id": receiver_id, "item_id": item_id})
        if receiver_inv['quantity'] > 1:
            await db.inventory.update_one(
                {"user_id": receiver_id, "item_id": item_id},
                {"$inc": {"quantity": -1}}
            )
        else:
            await db.inventory.delete_one({"user_id": receiver_id, "item_id": item_id})
        
        # Add to sender
        sender_inv = await db.inventory.find_one({"user_id": sender_id, "item_id": item_id})
        if sender_inv:
            await db.inventory.update_one(
                {"user_id": sender_id, "item_id": item_id},
                {"$inc": {"quantity": 1}}
            )
        else:
            inv_item = InventoryItem(user_id=sender_id, item_id=item_id)
            inv_dict = inv_item.model_dump()
            inv_dict['first_obtained_at'] = inv_dict['first_obtained_at'].isoformat()
            await db.inventory.insert_one(inv_dict)
    
    # Transfer tokens
    await db.users.update_one({"id": sender_id}, {"$inc": {"currency": -trade['sender_tokens'] + trade['receiver_tokens']}})
    await db.users.update_one({"id": receiver_id}, {"$inc": {"currency": trade['sender_tokens'] - trade['receiver_tokens']}})
    
    # Update trade status
    await db.trade_requests.update_one({"id": trade_id}, {"$set": {"status": "accepted"}})
    
    return {"message": "Trade accepted successfully"}

@api_router.put("/trades/{trade_id}/decline")
async def decline_trade(trade_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Get trade
    trade = await db.trade_requests.find_one({"id": trade_id})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    # Must be receiver
    if trade['receiver_id'] != user_id:
        raise HTTPException(status_code=403, detail="Not your trade to decline")
    
    if trade['status'] != "pending":
        raise HTTPException(status_code=400, detail="Trade already processed")
    
    # Update trade status
    await db.trade_requests.update_one({"id": trade_id}, {"$set": {"status": "declined"}})
    
    return {"message": "Trade declined"}

@api_router.get("/items")
async def get_all_items():
    """Get all available items in the game"""
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    return items

@api_router.get("/users")
async def get_all_users():
    """Get all users (for trading)"""
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return users

@api_router.post("/seed-items")
async def seed_items():
    """Seed initial items - only run once"""
    # Check if items already exist
    existing_count = await db.items.count_documents({})
    if existing_count > 0:
        return {"message": f"Items already seeded ({existing_count} items exist)"}
    
    items = [
        # Legendary (1%)
        {"name": "Dragon Soul", "rarity": "Legendary", "emoji": "🐉", "description": "The essence of an ancient dragon"},
        {"name": "Crown of Kings", "rarity": "Legendary", "emoji": "👑", "description": "Worn by legendary rulers"},
        {"name": "Phoenix Feather", "rarity": "Legendary", "emoji": "🔥", "description": "Grants the power of rebirth"},
        
        # Epic (4%)
        {"name": "Diamond Sword", "rarity": "Epic", "emoji": "⚔️", "description": "Forged in celestial flames"},
        {"name": "Magic Crystal", "rarity": "Epic", "emoji": "💎", "description": "Radiates mystical energy"},
        {"name": "Golden Chalice", "rarity": "Epic", "emoji": "🏆", "description": "Symbol of ultimate victory"},
        {"name": "Ancient Scroll", "rarity": "Epic", "emoji": "📜", "description": "Contains forgotten knowledge"},
        {"name": "Wizard Hat", "rarity": "Epic", "emoji": "🎩", "description": "Amplifies magical powers"},
        
        # Rare (15%)
        {"name": "Silver Shield", "rarity": "Rare", "emoji": "🛡️", "description": "Protects against dark magic"},
        {"name": "Enchanted Book", "rarity": "Rare", "emoji": "📚", "description": "Teaches powerful spells"},
        {"name": "Mystic Orb", "rarity": "Rare", "emoji": "🔮", "description": "Reveals hidden truths"},
        {"name": "Golden Key", "rarity": "Rare", "emoji": "🔑", "description": "Opens mysterious doors"},
        {"name": "Star Gem", "rarity": "Rare", "emoji": "⭐", "description": "Sparkles with cosmic power"},
        {"name": "Thunder Hammer", "rarity": "Rare", "emoji": "🔨", "description": "Strikes with lightning"},
        
        # Uncommon (30%)
        {"name": "Iron Sword", "rarity": "Uncommon", "emoji": "🗡️", "description": "A reliable weapon"},
        {"name": "Health Potion", "rarity": "Uncommon", "emoji": "🧪", "description": "Restores vitality"},
        {"name": "Compass", "rarity": "Uncommon", "emoji": "🧭", "description": "Never get lost"},
        {"name": "Torch", "rarity": "Uncommon", "emoji": "🔦", "description": "Lights the way"},
        {"name": "Map", "rarity": "Uncommon", "emoji": "🗺️", "description": "Shows secret locations"},
        {"name": "Backpack", "rarity": "Uncommon", "emoji": "🎒", "description": "Carry more items"},
        {"name": "Bow", "rarity": "Uncommon", "emoji": "🏹", "description": "Strike from afar"},
        {"name": "Shield", "rarity": "Uncommon", "emoji": "🛡️", "description": "Basic protection"},
        
        # Common (50%)
        {"name": "Wood Stick", "rarity": "Common", "emoji": "🪵", "description": "Basic starting weapon"},
        {"name": "Rock", "rarity": "Common", "emoji": "🪨", "description": "Just a rock"},
        {"name": "Apple", "rarity": "Common", "emoji": "🍎", "description": "A healthy snack"},
        {"name": "Bread", "rarity": "Common", "emoji": "🍞", "description": "Basic food"},
        {"name": "Water Bottle", "rarity": "Common", "emoji": "💧", "description": "Stay hydrated"},
        {"name": "Rope", "rarity": "Common", "emoji": "🪢", "description": "Useful for climbing"},
        {"name": "Feather", "rarity": "Common", "emoji": "🪶", "description": "Light as air"},
        {"name": "Coin", "rarity": "Common", "emoji": "🪙", "description": "A single coin"},
        {"name": "Leaf", "rarity": "Common", "emoji": "🍃", "description": "From a mysterious tree"},
        {"name": "Shell", "rarity": "Common", "emoji": "🐚", "description": "From the ocean"},
    ]
    
    # Add IDs to items
    for item in items:
        item['id'] = str(uuid.uuid4())
    
    await db.items.insert_many(items)
    
    return {"message": f"Successfully seeded {len(items)} items"}

@api_router.post("/seed-packs")
async def seed_pack_types():
    """Seed pack types"""
    existing_count = await db.pack_types.count_documents({})
    if existing_count > 0:
        return {"message": f"Pack types already seeded ({existing_count} packs exist)"}
    
    pack_types = [
        {
            "id": str(uuid.uuid4()),
            "name": "Starter Pack",
            "theme": "Basic",
            "cost": 50,
            "emoji": "📦",
            "description": "A basic pack with standard odds",
            "rarity_odds": {"Common": 50, "Uncommon": 30, "Rare": 15, "Epic": 4, "Legendary": 1}
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Christmas Pack",
            "theme": "Christmas",
            "cost": 150,
            "emoji": "🎄",
            "description": "Festive pack with better rare item chances",
            "rarity_odds": {"Common": 35, "Uncommon": 30, "Rare": 25, "Epic": 8, "Legendary": 2}
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Arcade Pack",
            "theme": "Arcade",
            "cost": 200,
            "emoji": "🕹️",
            "description": "Retro gaming themed with high epic chances",
            "rarity_odds": {"Common": 30, "Uncommon": 25, "Rare": 25, "Epic": 15, "Legendary": 5}
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Legendary Pack",
            "theme": "Premium",
            "cost": 500,
            "emoji": "⭐",
            "description": "Ultimate pack with highest legendary chances",
            "rarity_odds": {"Common": 20, "Uncommon": 20, "Rare": 30, "Epic": 20, "Legendary": 10}
        }
    ]
    
    await db.pack_types.insert_many(pack_types)
    
    return {"message": f"Successfully seeded {len(pack_types)} pack types"}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
