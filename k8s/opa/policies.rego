package kubernetes.admission

# Deny deployments that do not define CPU/Memory limits
deny[msg] {
  input.request.kind.kind == "Deployment"
  container := input.request.object.spec.template.spec.containers[_]
  not container.resources.limits
  msg := sprintf("CPU/Memory resource limits are required for container '%v' in Deployment '%v'.", [container.name, input.request.object.metadata.name])
}

# Deny deployments running containers with root privileges
deny[msg] {
  input.request.kind.kind == "Deployment"
  container := input.request.object.spec.template.spec.containers[_]
  container.securityContext.runAsNonRoot == false
  msg := sprintf("Running container '%v' as root is forbidden under corporate security policies.", [container.name])
}

# Enforce Istio sidecar injection on namespace creation
deny[msg] {
  input.request.kind.kind == "Namespace"
  not input.request.object.metadata.labels["istio-injection"] == "enabled"
  msg := sprintf("New namespace '%v' must configure label 'istio-injection: enabled' for service mesh compliance.", [input.request.object.metadata.name])
}
