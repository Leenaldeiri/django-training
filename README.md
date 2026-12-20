# Mini-Masar – Mutamer Management System

## Project Overview

Mini-Masar is a Django-based web application developed as part of the Full Stack Internship Training.

The project manages Mutamer (pilgrim) records and Umrah groups. It provides REST API endpoints for managing data, user authentication, and permissions.

## Technologies Used

- Python
- Django
- Django REST Framework
- SQLite
- Django REST Framework Token Authentication

## Features

- User registration and login.
- Token-based authentication.
- Protected API endpoints.
- Mutamer management (Create, Read, Update, Delete).
- Umrah group management.
- Add and remove Mutamers from Umrah groups.
- Group ownership: users can manage their own groups.
- Input validation and error handling.
- Pagination and filtering for Mutamer records.
- Web pages for displaying Umrah groups and group details.

## Project Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Leenaldeiri/django-training.git
cd django-training
```

### 2. Create and Activate a Virtual Environment

```bash
python -m venv venv
```

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables

Create a `.env` file in the project root directory and add the required environment variables.

Use `.env.example` as a reference.

Never commit the actual `.env` file because it contains sensitive information.

### 5. Apply Database Migrations

```bash
python manage.py makemigrations
python manage.py migrate
```

### 6. Create an Admin User (Optional)

```bash
python manage.py createsuperuser
```

### 7. Run the Development Server

```bash
python manage.py runserver
```

Open the application at:

`http://127.0.0.1:8000/`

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

## Security

- Passwords are handled using Django's built-in password hashing.
- Authentication is required for protected API endpoints.
- Users can only access and manage their own Umrah groups.
- Sensitive environment variables are stored outside the source code.
- Input validation helps prevent invalid data and duplicate passport numbers.

## Notes

This project was developed for educational and internship training purposes.