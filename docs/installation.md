# Portable k3d installation

## Supported installation

ChoiceCraft runs locally in k3d on Docker. Docker Compose is intentionally unsupported for this release so development, QA, and portable installations use the same Kubernetes path.

## Hardware and network

- 64-bit macOS, Linux, or Windows 11.
- At least 2 CPU cores, 4 GB system RAM, and 5 GB free disk are recommended.
- Allocate at least 2 GB RAM to Docker Desktop.
- Internet is needed for the initial clone and container image downloads.
- Port 8080 must be free, or set another `K3D_HTTP_PORT` in `.env` before the first installation.

## Install requirements

### macOS

1. Install and start [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/).
2. Install Homebrew if it is not already installed.
3. Install the command-line tools:

   ```bash
   brew install git curl kubectl k3d
   ```

4. Verify them:

   ```bash
   docker info
   k3d version
   kubectl version --client
   git --version
   curl --version
   ```

### Linux

1. Install and start [Docker Engine](https://docs.docker.com/engine/install/) for the distribution, and configure the current user to run Docker according to organizational policy.
2. Install [kubectl](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/) and [k3d](https://k3d.io/stable/#installation) from their official instructions.
3. Install Git and curl with the distribution package manager.
4. Run `sh scripts/check-requirements.sh` after cloning.

### Windows 11

1. Install and start [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/) with the WSL 2 backend.
2. Install PowerShell 7 or newer: `winget install --id Microsoft.PowerShell -e`.
3. In PowerShell 7, install tools using an approved package manager, for example:

   ```powershell
   winget install --id Git.Git -e
   winget install --id Kubernetes.kubectl -e
   winget install --id k3d.k3d -e
   ```

4. Start a new PowerShell 7 session and verify `docker info`, `k3d version`, `kubectl version --client`, and `git --version`.

Official kubectl installation options for all supported systems are maintained by [Kubernetes](https://kubernetes.io/docs/tasks/tools/).

## Install ChoiceCraft

Clone the repository, enter it, and optionally edit `.env.example`. The installation script creates `.env` when it is absent.

macOS/Linux:

```bash
sh scripts/install.sh
```

Windows PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\install.ps1
```

Expected final output contains `Installation verified at http://localhost:8080`. Open that address and create a small evaluation.

## Configuration safety

- Never commit `.env` or paste an API key into browser fields.
- Use only letters, numbers, dot, underscore, and hyphen in the local PostgreSQL username/password because they are embedded in a connection URL.
- Use a different local password before storing non-demo decisions.
- An empty OpenAI key is valid and activates the labelled curated fallback.
- To change the port after creating the cluster, back up, delete the cluster, edit `.env`, and reinstall.

## Troubleshooting

### Docker is not running

Start Docker Desktop or the Linux Docker service, wait for `docker info` to succeed, then rerun the installer.

### Port already allocated

Set `K3D_HTTP_PORT=8081` in `.env` before cluster creation, or stop the process using port 8080.

### Pods do not become ready

```bash
kubectl -n vendorlens get pods
kubectl -n vendorlens describe pod -l app=vendorlens
kubectl -n vendorlens logs deployment/vendorlens
kubectl -n vendorlens logs deployment/postgres
```

### Reset local QA environment

Back up first. Then run `sh scripts/k3d-down.sh` (or `.\scripts\k3d-down.ps1` on Windows) and reinstall. Resetting deletes local evaluation data.
