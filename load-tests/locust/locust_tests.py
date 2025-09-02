# APEnt Load Testing with Locust
# Python-based load testing alternative using Locust framework

import json
import random
import time
import uuid
from datetime import datetime, timedelta

from locust import HttpUser, task, between, events
from locust.contrib.fasthttp import FastHttpUser


class APEntBaseUser(FastHttpUser):
    """Base user class with common APEnt functionality"""
    
    wait_time = between(1, 5)  # Wait 1-5 seconds between tasks
    
    def on_start(self):
        """Initialize user session"""
        self.auth_token = self.get_auth_token()
        self.user_data = self.generate_user_data()
        self.headers = {
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {self.auth_token}',
            'User-Agent': 'locust-load-test/1.0'
        }
    
    def get_auth_token(self):
        """Get authentication token"""
        # In real scenario, this would authenticate with the API
        return 'test-auth-token-' + str(uuid.uuid4())[:8]
    
    def generate_user_data(self):
        """Generate test user data"""
        return {
            'user_id': random.randint(1, 1000),
            'department': random.choice(['procurement', 'finance', 'operations', 'sales']),
            'role': random.choice(['user', 'manager', 'admin'])
        }


class OrderBurstUser(APEntBaseUser):
    """Simulates high-volume order creation and processing"""
    
    weight = 40  # 40% of users will be order users
    
    @task(70)
    def create_purchase_order(self):
        """Create a new purchase order"""
        order_data = self.generate_purchase_order()
        
        with self.client.post(
            '/api/orders',
            json=order_data,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 201:
                response.success()
                # Store order ID for follow-up actions
                order_response = response.json()
                self.environment.shared_data.setdefault('order_ids', []).append(
                    order_response.get('id')
                )
            else:
                response.failure(f"Failed to create order: {response.text}")
    
    @task(15)
    def approve_order(self):
        """Approve an existing order (admin action)"""
        order_ids = getattr(self.environment, 'shared_data', {}).get('order_ids', [])
        if not order_ids:
            order_id = random.randint(1, 1000)  # Fallback to random ID
        else:
            order_id = random.choice(order_ids)
        
        approval_data = {
            'status': 'approved',
            'approvedBy': 'load-test-admin',
            'approvalNotes': 'Approved during load test',
            'approvalDate': datetime.now().isoformat()
        }
        
        with self.client.put(
            f'/api/orders/{order_id}/approve',
            json=approval_data,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to approve order: {response.text}")
    
    @task(10)
    def modify_order(self):
        """Modify an existing order"""
        order_ids = getattr(self.environment, 'shared_data', {}).get('order_ids', [])
        order_id = random.choice(order_ids) if order_ids else random.randint(1, 1000)
        
        modifications = {
            'priority': 'urgent',
            'notes': f'Modified during load test at {datetime.now().isoformat()}',
            'items': self.generate_order_items()[:3]  # Add some items
        }
        
        with self.client.patch(
            f'/api/orders/{order_id}',
            json=modifications,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to modify order: {response.text}")
    
    @task(5)
    def three_way_matching(self):
        """Perform three-way matching (PO, GRN, Invoice)"""
        order_ids = getattr(self.environment, 'shared_data', {}).get('order_ids', [])
        order_id = random.choice(order_ids) if order_ids else random.randint(1, 1000)
        
        matching_data = {
            'orderId': order_id,
            'grnNumber': f'GRN-{int(time.time())}-{random.randint(1000, 9999)}',
            'invoiceNumber': f'INV-{int(time.time())}-{random.randint(1000, 9999)}',
            'matchingRules': ['quantity', 'price', 'delivery_date']
        }
        
        with self.client.post(
            f'/api/orders/{order_id}/three-way-matching',
            json=matching_data,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to perform three-way matching: {response.text}")
    
    def generate_purchase_order(self):
        """Generate realistic purchase order data"""
        suppliers = [f'Supplier {i}' for i in range(1, 51)]
        categories = ['Electronics', 'Office Supplies', 'Software', 'Hardware', 'Services']
        
        return {
            'supplierName': random.choice(suppliers),
            'category': random.choice(categories),
            'items': self.generate_order_items(),
            'totalAmount': random.randint(1000, 100000),
            'currency': 'INR',
            'priority': random.choice(['low', 'normal', 'high', 'urgent']),
            'department': self.user_data['department'],
            'requestedBy': self.user_data['user_id'],
            'deliveryDate': (datetime.now() + timedelta(days=random.randint(7, 30))).isoformat(),
            'notes': f'Load test order - {int(time.time())}'
        }
    
    def generate_order_items(self):
        """Generate order items"""
        item_count = random.randint(1, 10)
        items = []
        
        for i in range(item_count):
            items.append({
                'name': f'Item {i + 1}',
                'description': f'Load test item {i + 1}',
                'quantity': random.randint(1, 100),
                'unitPrice': random.randint(10, 1000),
                'category': random.choice(['Electronics', 'Office Supplies', 'Software'])
            })
        
        return items


class ReferralSpikeUser(APEntBaseUser):
    """Simulates referral spikes and viral growth"""
    
    weight = 35  # 35% of users will be referral users
    
    @task(40)
    def register_referral(self):
        """Register a new referral"""
        referral_data = self.generate_referral()
        
        with self.client.post(
            '/api/referrals',
            json=referral_data,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 201:
                response.success()
                # Store referral data for tracking
                referral_response = response.json()
                self.environment.shared_data.setdefault('referrals', []).append({
                    'id': referral_response.get('referralId'),
                    'trackingCode': referral_response.get('trackingCode')
                })
            elif response.status_code == 409:  # Duplicate referral
                response.success()  # This is expected behavior
            else:
                response.failure(f"Failed to register referral: {response.text}")
    
    @task(25)
    def track_referral_activity(self):
        """Track referral clicks and visits"""
        referrals = getattr(self.environment, 'shared_data', {}).get('referrals', [])
        if referrals:
            referral = random.choice(referrals)
            tracking_code = referral['trackingCode']
        else:
            tracking_code = f'TRACK-{random.randint(100000, 999999)}'
        
        tracking_data = {
            'trackingCode': tracking_code,
            'eventType': random.choice(['click', 'visit', 'view', 'interaction']),
            'source': random.choice(['email', 'social', 'direct', 'search']),
            'userAgent': 'locust-load-test',
            'ipAddress': '127.0.0.1',
            'timestamp': datetime.now().isoformat(),
            'metadata': {
                'page': random.choice(['homepage', 'product', 'signup', 'checkout']),
                'sessionId': f'session-{random.randint(100000, 999999)}'
            }
        }
        
        with self.client.post(
            '/api/referrals/track',
            json=tracking_data,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to track referral: {response.text}")
    
    @task(20)
    def convert_referral(self):
        """Convert referral to order"""
        referrals = getattr(self.environment, 'shared_data', {}).get('referrals', [])
        referral_id = random.choice(referrals)['id'] if referrals else random.randint(1, 1000)
        
        conversion_data = {
            'referralId': referral_id,
            'conversionType': 'purchase',
            'conversionValue': random.randint(1000, 50000)
        }
        
        with self.client.post(
            f'/api/referrals/{referral_id}/convert',
            json=conversion_data,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to convert referral: {response.text}")
    
    @task(15)
    def process_payout(self):
        """Process referral payout"""
        referrals = getattr(self.environment, 'shared_data', {}).get('referrals', [])
        referral_id = random.choice(referrals)['id'] if referrals else random.randint(1, 1000)
        
        payout_data = {
            'referralId': referral_id,
            'payoutMethod': random.choice(['bank_transfer', 'digital_wallet', 'credit']),
            'bankDetails': {
                'accountNumber': f'ACC{random.randint(100000, 999999)}',
                'ifscCode': 'BARB0TEST01',
                'accountHolder': 'Test Referrer'
            }
        }
        
        # Use admin headers for payout processing
        admin_headers = dict(self.headers)
        admin_headers['Authorization'] = 'Bearer admin-token'
        
        with self.client.post(
            f'/api/referrals/{referral_id}/payout',
            json=payout_data,
            headers=admin_headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to process payout: {response.text}")
    
    def generate_referral(self):
        """Generate referral data"""
        return {
            'referrerId': self.user_data['user_id'],
            'referrerEmail': f'user{self.user_data["user_id"]}@example.com',
            'refereeEmail': f'referee{int(time.time())}@example.com',
            'refereeName': f'Test Referee {int(time.time())}',
            'channel': random.choice(['website', 'mobile', 'partner', 'direct']),
            'source': random.choice(['google', 'facebook', 'linkedin', 'organic', 'referral']),
            'campaignId': f'campaign-{random.randint(1, 10)}',
            'incentiveRate': random.choice([0.01, 0.02, 0.03, 0.05, 0.1]),
            'metadata': {
                'userAgent': 'locust-load-test',
                'ip': '127.0.0.1',
                'timestamp': datetime.now().isoformat()
            }
        }


class DashboardQueriesUser(APEntBaseUser):
    """Simulates heavy dashboard usage and analytics queries"""
    
    weight = 25  # 25% of users will be dashboard users
    
    @task(30)
    def load_dashboard_widgets(self):
        """Load dashboard widgets"""
        widget_types = ['order_count', 'total_revenue', 'revenue_trend', 'top_suppliers']
        widget_type = random.choice(widget_types)
        
        params = {
            'timeRange': random.choice(['1h', '24h', '7d', '30d']),
            'refresh': random.choice(['true', 'false'])
        }
        
        with self.client.get(
            f'/api/dashboard/widgets/{widget_type}',
            params=params,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to load widget: {response.text}")
    
    @task(25)
    def generate_reports(self):
        """Generate analytics reports"""
        report_types = [
            'financial_summary',
            'procurement_analysis', 
            'referral_performance',
            'supplier_evaluation'
        ]
        
        report_type = random.choice(report_types)
        report_params = {
            'dateRange': {
                'start': (datetime.now() - timedelta(days=random.randint(7, 90))).isoformat(),
                'end': datetime.now().isoformat()
            },
            'format': 'detailed',
            'includeCharts': True
        }
        
        with self.client.post(
            f'/api/dashboard/reports/{report_type}',
            json=report_params,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to generate report: {response.text}")
    
    @task(20)
    def query_realtime_data(self):
        """Query real-time dashboard data"""
        endpoints = ['live-orders', 'active-sessions', 'payment-processing', 'system-metrics']
        endpoint = random.choice(endpoints)
        
        params = {
            'limit': random.randint(50, 200),
            'refresh': True,
            'includeMetrics': True
        }
        
        with self.client.get(
            f'/api/dashboard/realtime/{endpoint}',
            params=params,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to query real-time data: {response.text}")
    
    @task(15)
    def search_and_filter(self):
        """Perform search and filter operations"""
        search_queries = [
            'suppliers with pending orders',
            'high-value transactions',
            'overdue payments',
            'compliance violations'
        ]
        
        search_params = {
            'query': random.choice(search_queries),
            'filters': {
                'department': random.choice(['procurement', 'finance', 'all']),
                'status': random.choice(['active', 'completed', 'pending', 'all'])
            },
            'sortBy': random.choice(['date', 'amount', 'priority']),
            'sortOrder': random.choice(['asc', 'desc']),
            'page': 1,
            'limit': random.randint(20, 100)
        }
        
        with self.client.post(
            '/api/dashboard/search',
            json=search_params,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to search: {response.text}")
    
    @task(10)
    def export_data(self):
        """Export dashboard data"""
        export_params = {
            'dataType': random.choice(['orders', 'referrals', 'payments', 'analytics']),
            'format': random.choice(['csv', 'xlsx', 'pdf', 'json']),
            'dateRange': {
                'start': (datetime.now() - timedelta(days=30)).isoformat(),
                'end': datetime.now().isoformat()
            },
            'includeHeaders': True,
            'compressed': random.choice([True, False])
        }
        
        with self.client.post(
            '/api/dashboard/export',
            json=export_params,
            headers=self.headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to export data: {response.text}")


# Event handlers for metrics and monitoring
@events.test_start.add_listener
def on_test_start(environment, **kwargs):
    """Initialize test environment"""
    print("Starting APEnt load test...")
    environment.shared_data = {}
    
    # Perform health check
    with environment.runner.user_classes[0](environment).client as client:
        response = client.get('/health')
        if response.status_code != 200:
            print(f"WARNING: System health check failed: {response.status_code}")
        else:
            print("System health check passed")


@events.test_stop.add_listener
def on_test_stop(environment, **kwargs):
    """Clean up and final reporting"""
    print("APEnt load test completed")
    
    # Log final statistics
    stats = environment.stats
    print(f"Total requests: {stats.total.num_requests}")
    print(f"Failed requests: {stats.total.num_failures}")
    print(f"Average response time: {stats.total.avg_response_time:.2f}ms")
    print(f"Max response time: {stats.total.max_response_time}ms")
    print(f"RPS: {stats.total.current_rps:.2f}")


# Custom TaskSet for complex scenarios
class ViralReferralTaskSet(APEntBaseUser):
    """Simulates viral referral campaigns with exponential growth"""
    
    @task
    def viral_referral_burst(self):
        """Simulate viral coefficient of 2-5 referrals per user"""
        viral_coefficient = random.randint(2, 5)
        
        for _ in range(viral_coefficient):
            referral_data = {
                'referrerId': self.user_data['user_id'],
                'referrerEmail': f'viral{random.randint(1000, 9999)}@example.com',
                'refereeEmail': f'referee{int(time.time())}{random.randint(1, 1000)}@example.com',
                'refereeName': f'Viral Referee {int(time.time())}',
                'channel': 'viral_spread',
                'source': 'referral',
                'campaignId': 'viral-campaign-1',
                'incentiveRate': 0.05,
                'metadata': {
                    'viralCoefficient': viral_coefficient,
                    'generationLevel': random.randint(1, 5)
                }
            }
            
            with self.client.post(
                '/api/referrals',
                json=referral_data,
                headers=self.headers,
                catch_response=True
            ) as response:
                if response.status_code in [201, 409]:  # Created or duplicate
                    response.success()
                else:
                    response.failure(f"Viral referral failed: {response.text}")
            
            # Small delay between viral referrals
            time.sleep(random.uniform(0.1, 0.5))


# Specialized user for stress testing
class StressTestUser(APEntBaseUser):
    """High-intensity user for stress testing"""
    
    wait_time = between(0.1, 1)  # Very aggressive timing
    
    @task(50)
    def rapid_fire_orders(self):
        """Create orders rapidly"""
        batch_size = random.randint(5, 15)
        for _ in range(batch_size):
            order_data = {
                'supplierName': f'StressSupplier{random.randint(1, 10)}',
                'totalAmount': random.randint(1000, 50000),
                'priority': 'urgent',
                'notes': f'Stress test order {int(time.time())}'
            }
            
            with self.client.post(
                '/api/orders',
                json=order_data,
                headers=self.headers,
                catch_response=True
            ) as response:
                if response.status_code == 201:
                    response.success()
                else:
                    response.failure(f"Rapid order creation failed: {response.text}")
    
    @task(30)
    def concurrent_dashboard_queries(self):
        """Execute multiple dashboard queries concurrently"""
        queries = [
            '/api/dashboard/widgets/order_count',
            '/api/dashboard/widgets/revenue_trend',
            '/api/dashboard/realtime/live-orders',
            '/api/dashboard/realtime/system-metrics'
        ]
        
        for query in queries:
            with self.client.get(
                query,
                headers=self.headers,
                catch_response=True
            ) as response:
                if response.status_code == 200:
                    response.success()
                else:
                    response.failure(f"Dashboard query failed: {response.text}")
    
    @task(20)
    def bulk_referral_processing(self):
        """Process multiple referrals rapidly"""
        for _ in range(random.randint(10, 25)):
            referral_data = {
                'referrerId': random.randint(1, 1000),
                'refereeEmail': f'stress{int(time.time())}{random.randint(1, 10000)}@example.com',
                'channel': 'stress_test',
                'incentiveRate': 0.02
            }
            
            with self.client.post(
                '/api/referrals',
                json=referral_data,
                headers=self.headers,
                catch_response=True
            ) as response:
                if response.status_code in [201, 409]:
                    response.success()
                else:
                    response.failure(f"Bulk referral failed: {response.text}")


if __name__ == '__main__':
    # This allows running the script directly for testing
    print("APEnt Locust Load Test Configuration")
    print("Available user classes:")
    print("- OrderBurstUser: High-volume order processing")
    print("- ReferralSpikeUser: Referral system stress testing")
    print("- DashboardQueriesUser: Dashboard and analytics queries")
    print("- ViralReferralTaskSet: Viral referral growth simulation")
    print("- StressTestUser: High-intensity stress testing")
    print("\nTo run tests:")
    print("locust -f locust_tests.py --host=http://localhost:3000")
