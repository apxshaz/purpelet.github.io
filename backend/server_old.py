from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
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
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Item(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    rarity: str  # Common, Uncommon, Rare, Epic, Legendary
    emoji: str
    description: str

class InventoryItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    item_id: str
    quantity: int = 1
    first_obtained_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PackOpenResult(BaseModel):
    items: List[dict]
    new_currency: int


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


# ==================== Game Logic ====================

RARITY_ODDS = {
    "Common": 50,
    "Uncommon": 30,
    "Rare": 15,
    "Epic": 4,
    "Legendary": 1
}

PACK_COST = 50
ITEMS_PER_PACK = 3

def get_random_item_by_rarity(items_by_rarity: dict) -> dict:
    """Select a random item based on rarity odds"""
    roll = random.randint(1, 100)
    cumulative = 0
    
    for rarity, odds in RARITY_ODDS.items():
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
            "currency": user.currency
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
            "currency": user['currency']
        }
    }

@api_router.get("/user/profile")
async def get_profile(current_user: dict = Depends(get_current_user)):
    return current_user

@api_router.post("/packs/open")
async def open_pack(current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    current_currency = current_user['currency']
    
    # Check if user has enough currency
    if current_currency < PACK_COST:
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
    obtained_items = []
    for _ in range(ITEMS_PER_PACK):
        item = get_random_item_by_rarity(items_by_rarity)
        obtained_items.append(item)
        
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
    
    # Deduct currency and increment packs opened
    new_currency = current_currency - PACK_COST
    await db.users.update_one(
        {"id": user_id},
        {
            "$set": {"currency": new_currency},
            "$inc": {"packs_opened": 1}
        }
    )
    
    return PackOpenResult(items=obtained_items, new_currency=new_currency)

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

@api_router.get("/items")
async def get_all_items():
    """Get all available items in the game"""
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    return items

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