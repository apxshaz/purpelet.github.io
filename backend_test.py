#!/usr/bin/env python3
"""
Blacket MVP Backend API Testing Suite
Tests all backend APIs for the Blacket pack opening game
"""

import requests
import json
import sys
from typing import Dict, Any, Optional

# Backend API URL
BASE_URL = "https://lingo-voice-6.preview.emergentagent.com/api"

class BlacketAPITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.token = None
        self.user_data = None
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, message: str, details: Any = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name} - {message}")
        if details and not success:
            print(f"   Details: {details}")
    
    def make_request(self, method: str, endpoint: str, data: Dict = None, headers: Dict = None) -> requests.Response:
        """Make HTTP request with proper error handling"""
        url = f"{self.base_url}{endpoint}"
        
        # Add auth header if token exists
        if self.token and headers is None:
            headers = {"Authorization": f"Bearer {self.token}"}
        elif self.token and headers:
            headers["Authorization"] = f"Bearer {self.token}"
            
        try:
            if method.upper() == "GET":
                response = self.session.get(url, headers=headers)
            elif method.upper() == "POST":
                response = self.session.post(url, json=data, headers=headers)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            return response
        except requests.exceptions.RequestException as e:
            print(f"Request failed: {e}")
            raise
    
    def test_user_registration(self):
        """Test user registration with testplayer/test1234"""
        print("\n=== Testing User Registration ===")
        
        data = {
            "username": "testplayer",
            "password": "test1234"
        }
        
        try:
            response = self.make_request("POST", "/auth/register", data)
            
            if response.status_code == 200:
                result = response.json()
                
                # Verify response structure
                if "token" in result and "user" in result:
                    user = result["user"]
                    if (user.get("username") == "testplayer" and 
                        user.get("currency") == 1000 and
                        "id" in user):
                        
                        self.token = result["token"]
                        self.user_data = user
                        self.log_test("User Registration", True, 
                                    f"Successfully registered user with 1000 starting currency")
                        return True
                    else:
                        self.log_test("User Registration", False, 
                                    "Invalid user data structure", user)
                else:
                    self.log_test("User Registration", False, 
                                "Missing token or user in response", result)
            else:
                self.log_test("User Registration", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("User Registration", False, f"Exception: {str(e)}")
            
        return False
    
    def test_user_login(self):
        """Test user login with same credentials"""
        print("\n=== Testing User Login ===")
        
        data = {
            "username": "testplayer", 
            "password": "test1234"
        }
        
        try:
            response = self.make_request("POST", "/auth/login", data, headers={})
            
            if response.status_code == 200:
                result = response.json()
                
                if "token" in result and "user" in result:
                    # Update token for subsequent requests
                    self.token = result["token"]
                    self.user_data = result["user"]
                    self.log_test("User Login", True, "Successfully logged in and received token")
                    return True
                else:
                    self.log_test("User Login", False, "Missing token in login response", result)
            else:
                self.log_test("User Login", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("User Login", False, f"Exception: {str(e)}")
            
        return False
    
    def test_get_user_profile(self):
        """Test getting user profile with token"""
        print("\n=== Testing Get User Profile ===")
        
        if not self.token:
            self.log_test("Get User Profile", False, "No token available")
            return False
            
        try:
            response = self.make_request("GET", "/user/profile")
            
            if response.status_code == 200:
                profile = response.json()
                
                if (profile.get("username") == "testplayer" and
                    "currency" in profile and
                    "id" in profile):
                    self.log_test("Get User Profile", True, 
                                f"Profile retrieved successfully - Currency: {profile.get('currency')}")
                    return True
                else:
                    self.log_test("Get User Profile", False, "Invalid profile data", profile)
            else:
                self.log_test("Get User Profile", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Get User Profile", False, f"Exception: {str(e)}")
            
        return False
    
    def test_get_all_items(self):
        """Test getting all items - should return 32 items"""
        print("\n=== Testing Get All Items ===")
        
        try:
            response = self.make_request("GET", "/items", headers={})
            
            if response.status_code == 200:
                items = response.json()
                
                if isinstance(items, list):
                    if len(items) == 32:
                        # Check item structure
                        if items and all(
                            "id" in item and "name" in item and "rarity" in item and 
                            "emoji" in item and "description" in item 
                            for item in items[:3]  # Check first 3 items
                        ):
                            rarities = set(item["rarity"] for item in items)
                            self.log_test("Get All Items", True, 
                                        f"Retrieved {len(items)} items with rarities: {rarities}")
                            return True
                        else:
                            self.log_test("Get All Items", False, "Items missing required fields")
                    else:
                        self.log_test("Get All Items", False, 
                                    f"Expected 32 items, got {len(items)}")
                else:
                    self.log_test("Get All Items", False, "Response is not a list", items)
            else:
                self.log_test("Get All Items", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Get All Items", False, f"Exception: {str(e)}")
            
        return False
    
    def test_open_pack(self, pack_number: int = 1):
        """Test opening a pack"""
        print(f"\n=== Testing Open Pack #{pack_number} ===")
        
        if not self.token:
            self.log_test(f"Open Pack #{pack_number}", False, "No token available")
            return False
            
        # Get current currency first
        profile_response = self.make_request("GET", "/user/profile")
        if profile_response.status_code != 200:
            self.log_test(f"Open Pack #{pack_number}", False, "Could not get current currency")
            return False
            
        current_currency = profile_response.json().get("currency", 0)
        expected_new_currency = current_currency - 50
        
        try:
            response = self.make_request("POST", "/packs/open")
            
            if response.status_code == 200:
                result = response.json()
                
                if ("items" in result and "new_currency" in result):
                    items = result["items"]
                    new_currency = result["new_currency"]
                    
                    # Verify 3 items returned
                    if len(items) == 3:
                        # Verify currency reduced by 50
                        if new_currency == expected_new_currency:
                            # Verify item structure
                            if all("id" in item and "name" in item and "rarity" in item 
                                  for item in items):
                                item_names = [item["name"] for item in items]
                                self.log_test(f"Open Pack #{pack_number}", True, 
                                            f"Pack opened successfully! Got: {item_names}. Currency: {current_currency} → {new_currency}")
                                return True
                            else:
                                self.log_test(f"Open Pack #{pack_number}", False, 
                                            "Items missing required fields")
                        else:
                            self.log_test(f"Open Pack #{pack_number}", False, 
                                        f"Currency mismatch. Expected {expected_new_currency}, got {new_currency}")
                    else:
                        self.log_test(f"Open Pack #{pack_number}", False, 
                                    f"Expected 3 items, got {len(items)}")
                else:
                    self.log_test(f"Open Pack #{pack_number}", False, 
                                "Missing items or new_currency in response", result)
            else:
                self.log_test(f"Open Pack #{pack_number}", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test(f"Open Pack #{pack_number}", False, f"Exception: {str(e)}")
            
        return False
    
    def test_get_inventory(self):
        """Test getting user inventory"""
        print("\n=== Testing Get Inventory ===")
        
        if not self.token:
            self.log_test("Get Inventory", False, "No token available")
            return False
            
        try:
            response = self.make_request("GET", "/inventory")
            
            if response.status_code == 200:
                inventory = response.json()
                
                if isinstance(inventory, list):
                    if len(inventory) > 0:
                        # Check inventory item structure
                        sample_item = inventory[0]
                        if ("id" in sample_item and "name" in sample_item and 
                            "quantity" in sample_item and "rarity" in sample_item):
                            
                            total_items = sum(item["quantity"] for item in inventory)
                            rarities = set(item["rarity"] for item in inventory)
                            self.log_test("Get Inventory", True, 
                                        f"Inventory retrieved: {len(inventory)} unique items, {total_items} total items. Rarities: {rarities}")
                            return True
                        else:
                            self.log_test("Get Inventory", False, 
                                        "Inventory items missing required fields", sample_item)
                    else:
                        self.log_test("Get Inventory", False, "Inventory is empty")
                else:
                    self.log_test("Get Inventory", False, "Inventory response is not a list", inventory)
            else:
                self.log_test("Get Inventory", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Get Inventory", False, f"Exception: {str(e)}")
            
        return False
    
    def test_insufficient_funds(self):
        """Test opening pack with insufficient funds"""
        print("\n=== Testing Insufficient Funds Edge Case ===")
        
        if not self.token:
            self.log_test("Insufficient Funds Test", False, "No token available")
            return False
            
        # First, get current currency
        profile_response = self.make_request("GET", "/user/profile")
        if profile_response.status_code != 200:
            self.log_test("Insufficient Funds Test", False, "Could not get current currency")
            return False
            
        current_currency = profile_response.json().get("currency", 0)
        
        # If user has enough currency, we need to spend it first
        packs_to_open = current_currency // 50
        if packs_to_open > 0:
            print(f"   User has {current_currency} currency. Opening {packs_to_open} packs to drain funds...")
            
            for i in range(packs_to_open):
                response = self.make_request("POST", "/packs/open")
                if response.status_code != 200:
                    break
        
        # Now try to open another pack (should fail)
        try:
            response = self.make_request("POST", "/packs/open")
            
            if response.status_code == 400:
                error_data = response.json()
                if "detail" in error_data and "currency" in error_data["detail"].lower():
                    self.log_test("Insufficient Funds Test", True, 
                                f"Correctly rejected pack opening with insufficient funds: {error_data['detail']}")
                    return True
                else:
                    self.log_test("Insufficient Funds Test", False, 
                                f"Wrong error message: {error_data}")
            else:
                self.log_test("Insufficient Funds Test", False, 
                            f"Expected 400 status, got {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Insufficient Funds Test", False, f"Exception: {str(e)}")
            
        return False
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🎮 Starting Blacket MVP Backend API Tests")
        print("=" * 50)
        
        # Test sequence
        tests_passed = 0
        total_tests = 0
        
        # 1. User Registration
        total_tests += 1
        if self.test_user_registration():
            tests_passed += 1
        
        # 2. User Login  
        total_tests += 1
        if self.test_user_login():
            tests_passed += 1
            
        # 3. Get User Profile
        total_tests += 1
        if self.test_get_user_profile():
            tests_passed += 1
            
        # 4. Get All Items
        total_tests += 1
        if self.test_get_all_items():
            tests_passed += 1
            
        # 5. Open First Pack
        total_tests += 1
        if self.test_open_pack(1):
            tests_passed += 1
            
        # 6. Get Inventory
        total_tests += 1
        if self.test_get_inventory():
            tests_passed += 1
            
        # 7. Open Multiple Packs (2-3 more)
        for pack_num in [2, 3]:
            total_tests += 1
            if self.test_open_pack(pack_num):
                tests_passed += 1
                
        # 8. Get Inventory Again (check for duplicates)
        total_tests += 1
        if self.test_get_inventory():
            tests_passed += 1
            
        # 9. Insufficient Funds Test
        total_tests += 1
        if self.test_insufficient_funds():
            tests_passed += 1
        
        # Summary
        print("\n" + "=" * 50)
        print(f"🎯 TEST SUMMARY: {tests_passed}/{total_tests} tests passed")
        
        if tests_passed == total_tests:
            print("🎉 ALL TESTS PASSED! Blacket MVP backend is working correctly.")
        else:
            print(f"⚠️  {total_tests - tests_passed} tests failed. See details above.")
            
        return tests_passed == total_tests

def main():
    """Main test runner"""
    tester = BlacketAPITester()
    success = tester.run_all_tests()
    
    if not success:
        sys.exit(1)

if __name__ == "__main__":
    main()