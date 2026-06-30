import asyncio
import random
import datetime
from backend.app.database import SessionLocal
from backend.app.models import ClusterMetric, CatalogService, Incident
from backend.app.websocket.manager import ws_manager

async def start_background_workers():
    print("Starting EPDMS background workers...")
    while True:
        try:
            db = SessionLocal()
            try:
                # 1. Update and broadcast cluster nodes metrics
                nodes = db.query(ClusterMetric).all()
                nodes_data = []
                for node in nodes:
                    node.cpu_utilization = max(5.0, min(99.0, node.cpu_utilization + random.uniform(-3.5, 3.5)))
                    node.memory_utilization = max(5.0, min(99.0, node.memory_utilization + random.uniform(-1.5, 1.5)))
                    nodes_data.append({
                        "id": node.id,
                        "node_name": node.node_name,
                        "cpu_utilization": round(node.cpu_utilization, 2),
                        "memory_utilization": round(node.memory_utilization, 2),
                        "pod_count": node.pod_count,
                        "status": node.status,
                        "region": node.region,
                        "instance_type": node.instance_type,
                        "updated_at": node.updated_at.isoformat() if node.updated_at else datetime.datetime.utcnow().isoformat()
                    })
                db.commit()
                await ws_manager.broadcast("cluster_metrics", nodes_data)

                # 2. Update and broadcast pod statuses
                services = db.query(CatalogService).all()
                pods = []
                for svc in services:
                    status_map = {
                        "Healthy": "Running",
                        "Building": "Running",
                        "Warning": "Running",
                        "Failing": "CrashLoopBackOff"
                    }
                    pod_status = status_map.get(svc.status, "Running")
                    
                    replicas = 2
                    if svc.status == "Failing":
                        replicas = 1
                    elif svc.status == "Building":
                        replicas = 3
                        
                    for r in range(replicas):
                        pods.append({
                            "name": f"{svc.name}-{random.choice(['abc', 'xyz'])}-{random.randint(1000, 9999)}",
                            "namespace": "dev",
                            "status": "Running" if (pod_status == "Running" and r == 0) else pod_status,
                            "restarts": 0 if pod_status == "Running" else random.randint(3, 12),
                            "cpu": f"{random.randint(10, 80)}m" if pod_status == "Running" else "0m",
                            "memory": f"{random.randint(64, 256)}Mi" if pod_status == "Running" else "12Mi",
                            "age": "2d 4h" if pod_status == "Running" else "15m",
                            "service": svc.name
                        })
                await ws_manager.broadcast("pods", pods)

                # 3. Golden Signals updates
                signals = {}
                for s in services:
                    status_multiplier = 1.0
                    error_rate = random.uniform(0.1, 0.5)
                    if s.status == "Failing":
                        status_multiplier = 4.0
                        error_rate = random.uniform(15.0, 35.0)
                    elif s.status == "Warning":
                        status_multiplier = 2.0
                        error_rate = random.uniform(2.0, 8.0)
                    
                    throughput = random.randint(150, 450)
                    latency = random.randint(15, 60) * status_multiplier
                    cpu = random.uniform(30.0, 65.0) * status_multiplier
                    mem = random.uniform(40.0, 75.0) * (1.1 if s.status == "Warning" else 1.0)
                    
                    signals[s.name] = {
                        "service_name": s.name,
                        "latency_ms": round(latency, 2),
                        "throughput_rps": throughput,
                        "error_rate_pct": round(error_rate, 2),
                        "cpu_saturation_pct": min(100.0, round(cpu, 2)),
                        "memory_saturation_pct": min(100.0, round(mem, 2))
                    }
                await ws_manager.broadcast("golden_signals", signals)

                # 4. Active incidents status
                incidents = db.query(Incident).filter(Incident.status != "Resolved").all()
                inc_data = [{
                    "id": inc.id,
                    "title": inc.title,
                    "severity": inc.severity,
                    "status": inc.status,
                    "service_name": inc.service_name,
                    "created_at": inc.created_at.isoformat() if inc.created_at else None
                } for inc in incidents]
                await ws_manager.broadcast("incidents", inc_data)

            finally:
                db.close()
        except Exception as e:
            print(f"Error in background metrics worker: {e}")
        
        await asyncio.sleep(5)
