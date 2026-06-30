import os
import random
import datetime

# Try to import scikit-learn; if it fails, we use our robust pure-Python fallback engines
try:
    import numpy as np
    import pandas as pd
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.ensemble import IsolationForest, RandomForestClassifier
    from sklearn.linear_model import LinearRegression
    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False

# Directory for storing models (if sklearn is active)
MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "saved_models")
os.makedirs(MODEL_DIR, exist_ok=True)

class AIOpsEngine:
    def __init__(self):
        self.is_trained = False
        if HAS_SKLEARN:
            self._setup_sklearn_models()
        else:
            print("AIOps Warning: Scikit-learn not available. Falling back to Pure-Python Math Regression and NLP engines.")
            self.is_trained = True

    def _setup_sklearn_models(self):
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer
            from sklearn.ensemble import IsolationForest, RandomForestClassifier
            from sklearn.linear_model import LinearRegression
            import joblib
            
            self.log_vectorizer = TfidfVectorizer(max_features=100)
            self.anomaly_detector = IsolationForest(n_estimators=100, contamination=0.1, random_state=42)
            self.root_cause_classifier = RandomForestClassifier(n_estimators=50, random_state=42)
            self.root_cause_vectorizer = TfidfVectorizer(max_features=50)
            self.cost_forecaster = LinearRegression()

            # Train models with mock data
            normal_logs = [
                "INFO - Database connection established successfully",
                "INFO - GET /api/v1/catalog/services returned 200 OK in 14ms",
                "INFO - POST /api/v1/auth/login returned 200 OK in 120ms",
                "INFO - User authenticated successfully with role Developer",
                "INFO - Celery task billing_sync completed successfully",
                "INFO - Redis cache hit rate: 94.2%",
                "INFO - Prometheus scraped metrics from endpoint /metrics in 4ms",
                "INFO - AWS S3 bucket synchronization completed successfully",
                "INFO - Pod microservice-deployment-abc-123 ready in namespace dev",
                "INFO - HPA scaled down deployment billing-service to 2 replicas"
            ] * 20
            
            anomalous_logs = [
                "CRITICAL - OutOfMemoryError: Java heap space in payment service",
                "ERROR - Failed to obtain connection from PostgreSQL pool after 30000ms",
                "CRITICAL - StackOverflowError during compilation of pipeline step build",
                "ERROR - Unauthorized attempt to read HashiCorp Vault secrets from 10.0.4.12",
                "WARNING - High response time detected: GET /api/v1/analytics returned 504 Gateway Timeout in 10000ms"
            ] * 2
            
            all_logs = normal_logs + anomalous_logs
            X_logs = self.log_vectorizer.fit_transform(all_logs)
            self.anomaly_detector.fit(X_logs)

            incidents = [
                ("Database connection pool exhausted due to heavy load", "DB Connection Leak"),
                ("PostgreSQL database crashed, connection refused", "RDS Instance Crash"),
                ("Out of memory on container, pod killed by OOMKiller", "Pod Resource Contention"),
                ("CPU utilization exceeded 95% on node", "Insufficient Node Allocation"),
                ("Unauthorized access attempt to service API gateway", "Security Breach / Unauthorized Call"),
                ("ArgoCD sync failed, invalid manifest yaml formatting", "GitOps Config Syntax Error"),
                ("Kafka topic offset mismatch, messages lagging behind", "Event Bus Latency"),
                ("Trivy docker security scan detected 15 critical vulnerabilities", "Vulnerable Container Image"),
                ("VPC routing table lost, traffic cannot access private subnets", "AWS VPC Routing Fault"),
                ("Service timeout waiting for billing microservice endpoint response", "Downstream Microservice Offline")
            ] * 10
            
            inc_texts, inc_causes = zip(*incidents)
            X_inc = self.root_cause_vectorizer.fit_transform(inc_texts)
            self.cause_mapping = list(set(inc_causes))
            y_inc = [self.cause_mapping.index(c) for c in inc_causes]
            self.root_cause_classifier.fit(X_inc, y_inc)

            # Simple linear cost trend
            days = np.array(range(1, 91)).reshape(-1, 1)
            costs = 100.0 + (days.flatten() * 0.45) + np.random.normal(0, 2, 90)
            self.cost_forecaster.fit(days, costs)

            self.is_trained = True
            
            # Save models
            joblib.dump(self.log_vectorizer, os.path.join(MODEL_DIR, "log_vectorizer.pkl"))
            joblib.dump(self.anomaly_detector, os.path.join(MODEL_DIR, "anomaly_detector.pkl"))
            joblib.dump(self.root_cause_classifier, os.path.join(MODEL_DIR, "root_cause_classifier.pkl"))
            joblib.dump(self.root_cause_vectorizer, os.path.join(MODEL_DIR, "root_cause_vectorizer.pkl"))
            joblib.dump(self.cost_forecaster, os.path.join(MODEL_DIR, "cost_forecaster.pkl"))
            joblib.dump(self.cause_mapping, os.path.join(MODEL_DIR, "cause_mapping.pkl"))
        except Exception as e:
            print(f"Error training models: {e}. Falling back to Pure-Python Engine.")
            global HAS_SKLEARN
            HAS_SKLEARN = False
            self.is_trained = True

    def predict_anomaly(self, log_message: str) -> dict:
        """Analyze log text and output anomaly score using a hybrid ML + Rule engine."""
        msg_lower = log_message.lower()
        anom_keywords = ["critical", "error", "oom", "outofmemory", "failed", "timeout", "exception", "refused", "unauthorized", "deadlock"]
        has_critical_keyword = any(kw in msg_lower for kw in anom_keywords)
        
        ml_score = 0.05
        if HAS_SKLEARN:
            try:
                X = self.log_vectorizer.transform([log_message])
                score = float(self.anomaly_detector.decision_function(X)[0])
                ml_score = max(0.0, min(1.0, -score + 0.5))
            except:
                pass

        # Hybrid boost: if it contains critical keywords, ensure it is flagged as anomaly
        if has_critical_keyword:
            final_score = max(0.75, ml_score)
            is_anomaly = True
        else:
            final_score = ml_score
            is_anomaly = final_score > 0.65
            
        return {"anomaly_score": round(final_score, 3), "is_anomaly": is_anomaly}

    def recommend_remediation(self, incident_title: str) -> dict:
        """Classify SRE incident and offer root cause/remediation recommendation."""
        if HAS_SKLEARN:
            try:
                X = self.root_cause_vectorizer.transform([incident_title])
                probs = self.root_cause_classifier.predict_proba(X)[0]
                best_idx = int(np.argmax(probs))
                confidence = float(probs[best_idx])
                root_cause = self.cause_mapping[best_idx]
            except:
                root_cause = None
        else:
            root_cause = None

        # Pure-Python Fallback (Text Classification Heuristic)
        if not root_cause:
            title_lower = incident_title.lower()
            confidence = 0.85
            
            if "connection" in title_lower or "pool" in title_lower:
                if "crash" in title_lower or "crashed" in title_lower:
                    root_cause = "RDS Instance Crash"
                else:
                    root_cause = "DB Connection Leak"
            elif "memory" in title_lower or "oom" in title_lower:
                root_cause = "Pod Resource Contention"
            elif "cpu" in title_lower or "utilization" in title_lower:
                root_cause = "Insufficient Node Allocation"
            elif "unauthorized" in title_lower or "access" in title_lower or "token" in title_lower:
                root_cause = "Security Breach / Unauthorized Call"
            elif "argocd" in title_lower or "yaml" in title_lower or "manifest" in title_lower:
                root_cause = "GitOps Config Syntax Error"
            elif "kafka" in title_lower or "lag" in title_lower:
                root_cause = "Event Bus Latency"
            elif "trivy" in title_lower or "vulnerability" in title_lower:
                root_cause = "Vulnerable Container Image"
            elif "vpc" in title_lower or "subnet" in title_lower:
                root_cause = "AWS VPC Routing Fault"
            else:
                root_cause = "Downstream Microservice Offline"

        remediations = {
            "DB Connection Leak": "Kill idle DB sessions, scale up RDS connection pool limit, or patch API database connection cleanup middleware.",
            "RDS Instance Crash": "Review PostgreSQL system engine tables, scale read replicas, or perform failover to RDS Multi-AZ secondary.",
            "Pod Resource Contention": "Increase deployment memory/CPU resource requests & limits in Helm chart; investigate memory leak in JVM/Node container.",
            "Insufficient Node Allocation": "Verify cluster autoscaler capability, trigger EKS node-group scaling, or deploy pod budget adjustments.",
            "Security Breach / Unauthorized Call": "Configure HashiCorp Vault token lease expiry, update ingress network rules, rotate API gateway JWT secret.",
            "GitOps Config Syntax Error": "Lint Helm chart manifests locally, validate argo-cd custom definitions, and execute a manual pull request revert.",
            "Event Bus Latency": "Scale Apache Kafka partitions, optimize consumer thread count, or reset consumer offset state to latest timestamp.",
            "Vulnerable Container Image": "Update base image version in Dockerfile, run Trivy scan check locally, or apply OS security patches.",
            "AWS VPC Routing Fault": "Verify AWS Route53 routing setup, cross-examine VPC internet gateway attachments, or check security group rules.",
            "Downstream Microservice Offline": "Apply circuit-breaker pattern, verify client timeout configuration, or scale backend replica counts."
        }

        remediation = remediations.get(root_cause, "Check recent commits, analyze OpenTelemetry distributed trace timeline, and review metrics.")

        return {
            "predicted_root_cause": root_cause,
            "confidence": confidence,
            "remediation_steps": remediation
        }

    def forecast_resource_cost(self, historical_costs: list) -> list:
        """Forecast the next 3 steps (months) based on recent cost history."""
        # Standard input: list of costs. If too small, populate with default growth trend
        if len(historical_costs) < 2:
            historical_costs = [1200.0, 1250.0, 1300.0, 1340.0, 1400.0, 1420.0]

        n = len(historical_costs)
        
        if HAS_SKLEARN:
            try:
                X = np.array(range(n)).reshape(-1, 1)
                y = np.array(historical_costs)
                lr = LinearRegression()
                lr.fit(X, y)
                
                forecast = []
                for next_step in range(n, n + 3):
                    pred = float(lr.predict([[next_step]])[0])
                    noise = np.random.normal(0, pred * 0.015)
                    forecast.append(round(max(10.0, pred + noise), 2))
                return forecast
            except:
                pass

        # Pure-Python Fallback (Least-squares Linear Regression math)
        # y = m * x + c
        sum_x = sum(range(n))
        sum_y = sum(historical_costs)
        sum_xx = sum(i * i for i in range(n))
        sum_xy = sum(i * val for i, val in enumerate(historical_costs))

        denominator = (n * sum_xx) - (sum_x * sum_x)
        if denominator == 0:
            m = 10.0  # fallback slope
        else:
            m = ((n * sum_xy) - (sum_x * sum_y)) / denominator

        c = (sum_y - (m * sum_x)) / n

        forecast = []
        for next_step in range(n, n + 3):
            pred = (m * next_step) + c
            # add small random noise
            noise = random.uniform(-pred * 0.02, pred * 0.02)
            forecast.append(round(max(10.0, pred + noise), 2))
            
        return forecast

# Instantiate global AIOps engine
aiops_engine = AIOpsEngine()
