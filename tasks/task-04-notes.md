# Task 04: Django ORM & Data Operations

## 1. What is Django ORM?

Django ORM (Object-Relational Mapping) allows us to interact with the database using Python code instead of writing SQL queries directly.

## 2. What is a QuerySet?

A QuerySet is a collection of database records returned by Django ORM. It allows us to retrieve and filter data.

## 3. Difference between get() and filter()

- `get()` returns one object that matches the given condition.
- `filter()` returns a QuerySet containing all matching objects.
- `get()` raises an exception if no object or multiple objects are found.

## 4. Create and Read Operations

- `objects.create()` creates and saves a new record.
- `objects.all()` retrieves all records.
- `objects.get()` retrieves one specific record.
- `objects.filter()` retrieves records matching a condition.

## 5. Update and Delete Operations

- To update a record, we retrieve it, change its fields, and call `save()`.
- To delete a record, we retrieve it and call `delete()`.

## 6. Practice

I practiced Django ORM operations using Django Shell with the Mutamer model, including creating, reading, filtering, searching, updating, and deleting records.