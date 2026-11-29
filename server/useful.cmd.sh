#create a virtual environement
python3 -m venv .venv

#Activate the virtual environement
source .venv/bin/activate

#check that the environement is activated
.venv/bin/python3

#upgrade pip
python -m pip install --upgrade pip

#if you get an error NoModuleNamedPip, then 
python -m ensurepip --upgrade

#Ignore all the files in .env
echo "*" > .venv/.gitignore
cp .env.example .env

# Start the container and force recreation
sudo docker compose up -d --force-recreate

# free the port 0.0.0.0:6379/tcp
sudo systemctl stop redis-server


# liberer le port 0.0.0.0:5432/tcp:
sudo systemctl stop postgresql

# stop a process running an a port
sudo lsof -i :[port]

# kill a process with a process ID (PID),
sudo kill -9 <PID>

#liste des conteneurs
sudo docker ps -a

#liste des elements du conteneur actuel
sudo docker compose ps

# Launch app
source .venv/bin/activate
sudo systemctl stop postgresql
sudo docker compose up -d
uv run uvicorn app.main:app --reload

# Reinitialize the containers
sudo docker compose down -v   # supprime les conteneurs ET les volumes
sudo docker compose up -d     # recrée tout proprement

#restart a container
sudo docker restart <container_id>

# Delete a container
docker rm --force redis

#delete __pycache__
find . -type d -name "__pycache__" -exec rm -rf "{}" \;