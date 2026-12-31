# Mini-Masar – Mutamer Management System

## Project Overview

Mini-Masar is a web application developed as part of the Full Stack Internship Training.

The system manages Mutamer (pilgrim) records and Umrah groups. It provides REST API endpoints, authentication, permissions, and a React frontend.

## Technologies Used

- Python
- Django
- Django REST Framework
- React
- Vite
- Bootstrap 5
- PostgreSQL
- SQLite (local development fallback)
- Docker and Docker Compose
- Django REST Framework Token Authentication

## Features

- User registration and login.
- Token-based authentication.
- Protected API endpoints.
- Mutamer management (Create, Read, Update, Delete).
- Umrah group management.
- Add and remove Mutamers from Umrah groups.
- Group ownership and permissions.
- Input validation and error handling.
- Pagination and filtering for Mutamer records.
- Dashboard with group and Mutamer statistics.
- React frontend with protected routes.
- Group search with 300ms debounce and status filtering.
- Group details and passport progress.
- MRZ import for adding Mutamer records.
- Dockerized backend, frontend, and PostgreSQL database.
- Persistent database and media storage using Docker volumes.

## Project Setup

### Option 1: Run with Docker (Recommended)

#### 1. Clone the Repository

```bash
git clone https://github.com/Leenaldeiri/django-training.git
cd django-training
```

#### 2. Configure Environment Variables

Create a `.env` file in the project root using `.env.example` as a reference.

Set the required environment variables, including the database name, username, password, and Django secret key.

Never commit the actual `.env` file.

#### 3. Start the Application

Make sure Docker Desktop is running, then execute:

```bash
docker compose up --build
```

Docker Compose starts three services:

- **db:** PostgreSQL database.
- **backend:** Django REST API.
- **frontend:** React application using Vite.

#### 4. Open the Application

- React Frontend: http://localhost:5173
- Django Backend: http://localhost:8000
- Django Admin: http://localhost:8000/admin/

#### 5. Create an Admin User (Optional)

```bash
docker compose exec backend python manage.py createsuperuser
```

#### 6. Stop the Application

```bash
docker compose down
```

This stops and removes containers but preserves named volumes and their data.

To remove containers and volumes:

```bash
docker compose down -v
```

**Warning:** This deletes the persistent PostgreSQL and media volume data.

### Option 2: Run Django Locally

#### 1. Create and Activate a Virtual Environment

```bash
python -m venv venv
```

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

#### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

#### 3. Configure Environment Variables

Create a `.env` file in the project root and configure the required variables.

For local SQLite development, leave `DB_HOST` empty.

#### 4. Apply Database Migrations

```bash
python manage.py migrate
```

#### 5. Run the Development Server

```bash
python manage.py runserver
```

Open:

http://127.0.0.1:8000/

## Authentication

The API uses token-based authentication.

After logging in, include the returned token in the request headers:

```http
Authorization: Token YOUR_TOKEN
```

Protected endpoints require a valid authentication token.

## Main API Features

- User registration and login.
- Mutamer list and detail endpoints.
- Umrah group list and detail endpoints.
- Adding Mutamers to groups.
- Removing Mutamers from groups.
- Dashboard statistics.
- MRZ import.

## Docker Volumes

Docker Compose uses named volumes to persist application data:

- `postgres_data`: Stores PostgreSQL database data.
- `media_data`: Stores uploaded passport images.

These volumes preserve data when containers are stopped or recreated.

Running `docker compose down -v` removes the named volumes and deletes their stored data.

## Security

- Passwords are handled using Django's built-in password hashing.
- Authentication is required for protected API endpoints.
- Users can only access and manage their own Umrah groups.
- Sensitive environment variables are stored outside the source code.
- Input validation helps prevent invalid data and duplicate passport numbers.
- React renders user-provided values as text rather than injecting raw HTML.

## Notes

This project was developed for educational and internship training purposes.




##---------------------------------------------------------------------


### Development Configuration

Set `DEBUG=True` in your `.env` file when running the project in the development environment.

This allows Django's development server to serve uploaded media files, including passport images.

**Note:** `DEBUG=True` is intended for development only and should be set to `False` in production.