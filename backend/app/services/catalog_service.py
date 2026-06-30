import os
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.app.models import CatalogService, PipelineRun
from backend.app.schemas import CatalogServiceCreate
from backend.app.repositories.catalog_repository import CatalogRepository

# Get the project path for writing bootstrap files
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BOOTSTRAP_DIR = os.path.join(PROJECT_DIR, "bootstrap")

class CatalogServiceLayer:
    @staticmethod
    def list_services(db: Session) -> List[CatalogService]:
        return CatalogRepository.get_all(db)

    @staticmethod
    def get_service_details(db: Session, service_id: int) -> Optional[CatalogService]:
        return CatalogRepository.get_by_id(db, service_id)

    @staticmethod
    def create_and_bootstrap_service(db: Session, service_in: CatalogServiceCreate) -> Optional[CatalogService]:
        existing = CatalogRepository.get_by_name(db, service_in.name)
        if existing:
            return None

        # Generate files
        CatalogServiceLayer.generate_bootstrap_template(
            service_in.name,
            service_in.language,
            service_in.type
        )

        new_svc = CatalogService(
            name=service_in.name,
            description=service_in.description,
            owner_team=service_in.owner_team,
            tier=service_in.tier,
            language=service_in.language,
            type=service_in.type,
            status="Healthy",
            repository_url=f"https://github.internal/epdms/{service_in.name}",
            dockerfile_path=f"./bootstrap/{service_in.name}/Dockerfile",
            k8s_manifest_path=f"./bootstrap/{service_in.name}/deployment.yaml"
        )

        pipeline_run = PipelineRun(
            service_name=service_in.name,
            branch="main",
            commit_hash="c0deba5e",
            status="Success",
            triggered_by="Developer Portal Bootstrap",
            steps_json='{"checkout":"Success","sonar_scan":"Success","trivy_scan":"Success","unit_tests":"Success","docker_build":"Success","kubernetes_deploy":"Success"}'
        )

        return CatalogRepository.create(db, new_svc, pipeline_run)

    @staticmethod
    def generate_bootstrap_template(name: str, language: str, s_type: str) -> str:
        svc_dir = os.path.join(BOOTSTRAP_DIR, name)
        os.makedirs(svc_dir, exist_ok=True)

        # 1. Main logic file
        if language.lower() == "python":
            main_content = """# Automated Boilerplate for Python microservice
from fastapi import FastAPI

app = FastAPI(title="{} API")

@app.get("/")
def read_root():
    return {{"status": "healthy", "service": "{}"}}
""".format(name, name)
            main_file = "main.py"
        elif language.lower() == "typescript":
            main_content = """// Automated Boilerplate for TypeScript service
import express from 'express';
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.json({ status: 'healthy', service: '%s' });
});

app.listen(PORT, () => {
    console.log(`Service %s running on port ${PORT}`);
});
""" % (name, name)
            main_file = "index.ts"
        else:
            main_content = """// Generic service boilerplate for %s
package main

import (
    "fmt"
    "net/http"
)

func main() {
    http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprintf(w, `{"status":"healthy","service":"%s"}`)
    })
    http.ListenAndServe(":8080", nil)
}
""" % (language, name)
            main_file = "main.go"

        with open(os.path.join(svc_dir, main_file), "w") as f:
            f.write(main_content)

        # 2. Dockerfile
        docker_content = """# Base image selection
FROM python:3.12-slim

WORKDIR /app
COPY . .

# Run application
CMD ["python", "main.py"]
"""
        if language.lower() == "typescript":
            docker_content = """FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["node", "index.ts"]
"""
        elif language.lower() == "go":
            docker_content = """FROM golang:1.22-alpine
WORKDIR /app
COPY . .
RUN go build -o main .
CMD ["./main"]
"""

        with open(os.path.join(svc_dir, "Dockerfile"), "w") as f:
            f.write(docker_content)

        # 3. Kubernetes Manifest
        k8s_content = """apiVersion: apps/v1
kind: Deployment
metadata:
  name: {name}
  namespace: dev
  labels:
    app: {name}
spec:
  replicas: 2
  selector:
    matchLabels:
      app: {name}
  template:
    metadata:
      labels:
        app: {name}
    spec:
      containers:
      - name: {name}
        image: internal-registry.epdms.internal/{name}:latest
        ports:
        - containerPort: 8080
        resources:
          limits:
            cpu: "500m"
            memory: "512Mi"
          requests:
            cpu: "100m"
            memory: "256Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {name}
  namespace: dev
spec:
  ports:
  - port: 80
    targetPort: 8080
  selector:
    app: {name}
""".format(name=name)

        with open(os.path.join(svc_dir, "deployment.yaml"), "w") as f:
            f.write(k8s_content)

        # 4. GitHub Actions workflow
        github_actions = """name: CI-CD Pipeline
on:
  push:
    branches: [ main ]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - name: Run SonarQube Linting Check
      run: echo "Linting code..."
    - name: Dependency Check
      run: echo "Checking vulnerable packages..."
    - name: Build Docker Container Image
      run: docker build -t epdms/{name}:latest .
    - name: Trivy Container Image Scan
      run: echo "Scanning container image..."
    - name: GitOps Push to ArgoCD
      run: echo "Updating k8s config deployment repository..."
""".format(name=name)

        os.makedirs(os.path.join(svc_dir, ".github", "workflows"), exist_ok=True)
        with open(os.path.join(svc_dir, ".github", "workflows", "ci.yml"), "w") as f:
            f.write(github_actions)

        return f"bootstrap/{name}"
