# Django Training - Task 02

## Setup
1. Create virtual environment:
   python -m venv venv
2. Activate it:
   venv\Scripts\activate
3. Install Django:
   pip install django
4. Create a `.env` file in `training_project` and add:
   SECRET_KEY=your-secret-key

## Run
1. Apply migrations:
   python manage.py migrate
2. Run server:
   python manage.py runserver