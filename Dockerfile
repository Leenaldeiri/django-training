
# Start with Python 3.12
FROM python:3.12-slim

# Set the working directory inside the container
WORKDIR /app

# Copy requirements first to use Docker cache
COPY requirements.txt .

# Install project dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the project files
COPY . .

# Expose Django port
EXPOSE 8000

# Start Django server
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
