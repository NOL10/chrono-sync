import requests
import sys
from datetime import datetime

class ChronoSyncAPITester:
    def __init__(self, base_url="https://97ad6129-88d0-4a3b-808a-80f9098afced.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                if 'application/x-www-form-urlencoded' in test_headers.get('Content-Type', ''):
                    response = requests.post(url, data=data, headers=test_headers, timeout=10)
                else:
                    response = requests.post(url, json=data, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"Response: {response_data}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"Error response: {error_data}")
                except:
                    print(f"Error response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_api_root(self):
        """Test API root endpoint"""
        return self.run_test("API Root", "GET", "", 200)

    def test_register_new_user(self):
        """Test user registration"""
        test_user = f"testuser_{datetime.now().strftime('%H%M%S')}"
        success, response = self.run_test(
            "Register New User",
            "POST",
            "auth/register",
            200,
            data={
                "username": test_user,
                "email": f"{test_user}@test.com",
                "password": "testpass123"
            }
        )
        if success:
            self.test_username = test_user
            self.test_password = "testpass123"
        return success

    def test_login_existing_user(self):
        """Test login with existing test user"""
        form_data = f"username=testuser456&password=password123"
        success, response = self.run_test(
            "Login Existing User",
            "POST",
            "auth/login",
            200,
            data=form_data,
            headers={'Content-Type': 'application/x-www-form-urlencoded'}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            print(f"Token received: {self.token[:20]}...")
            return True
        return False

    def test_login_new_user(self):
        """Test login with newly registered user"""
        if not hasattr(self, 'test_username'):
            print("❌ Skipping - No test user registered")
            return False
            
        form_data = f"username={self.test_username}&password={self.test_password}"
        success, response = self.run_test(
            "Login New User",
            "POST",
            "auth/login",
            200,
            data=form_data,
            headers={'Content-Type': 'application/x-www-form-urlencoded'}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            return True
        return False

    def test_get_user_profile(self):
        """Test getting user profile with token"""
        if not self.token:
            print("❌ Skipping - No token available")
            return False
            
        return self.run_test("Get User Profile", "GET", "auth/users/me", 200)[0]

    def test_invalid_login(self):
        """Test login with invalid credentials"""
        form_data = "username=invalid&password=invalid"
        success, _ = self.run_test(
            "Invalid Login",
            "POST",
            "auth/login",
            401,
            data=form_data,
            headers={'Content-Type': 'application/x-www-form-urlencoded'}
        )
        return success

def main():
    print("🚀 Starting ChronoSync Backend API Tests")
    print("=" * 50)
    
    tester = ChronoSyncAPITester()
    
    # Test sequence
    tests = [
        tester.test_api_root,
        tester.test_register_new_user,
        tester.test_login_new_user,
        tester.test_get_user_profile,
        tester.test_login_existing_user,
        tester.test_get_user_profile,
        tester.test_invalid_login
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Backend API Test Results:")
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"Success rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("✅ Backend APIs are working well!")
        return 0
    else:
        print("❌ Backend has significant issues!")
        return 1

if __name__ == "__main__":
    sys.exit(main())