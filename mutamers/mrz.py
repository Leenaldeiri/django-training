import re
from datetime import date

def check_digit(value):
    weights = [7, 3, 1]
    total = 0

    for index, char in enumerate(value):
        if char == "<":
            number = 0
        elif char.isdigit():
            number = int(char)
        elif "A" <= char <= "Z":
            number = ord(char) - ord("A") + 10
        else:
            raise ValueError("Invalid character in MRZ data.")

        total += number * weights[index % 3]

    return total % 10

def clean_and_validate_mrz(line1, line2):
    errors = []

    # Clean the input
    line1 = line1.strip().upper()
    line2 = line2.strip().upper()

    # Check line lengths
    if len(line1) != 44:
        errors.append("MRZ line 1 must contain exactly 44 characters.")

    if len(line2) != 44:
        errors.append("MRZ line 2 must contain exactly 44 characters.")

    # Check document type
    if not line1.startswith("P"):
        errors.append("MRZ line 1 must start with P.")

    # Check allowed characters
    if not re.fullmatch(r"[A-Z0-9<]*", line1):
        errors.append("MRZ line 1 contains invalid characters.")

    if not re.fullmatch(r"[A-Z0-9<]*", line2):
        errors.append("MRZ line 2 contains invalid characters.")

    if errors:
        raise ValueError("\n".join(errors))

    return line1, line2

def validate_check_digits(line2, errors):
    checks = [
        (
            "Passport number",
            line2[0:9],
            line2[9],
        ),
        (
            "Date of birth",
            line2[13:19],
            line2[19],
        ),
        (
            "Passport expiry date",
            line2[21:27],
            line2[27],
        ),
        (
            "Personal number",
            line2[28:42],
            line2[42],
        ),
        (
            "Final composite",
            line2[0:10] + line2[13:20] + line2[21:43],
            line2[43],
        ),
    ]

    for field_name, value, expected_digit in checks:
        if not expected_digit.isdigit():
            errors.append(
                f"{field_name} check digit is invalid."
            )
            continue

        if check_digit(value) != int(expected_digit):
            errors.append(
                f"{field_name} check digit is wrong."
            )

def parse_mrz_date(value, is_expiry=False):
    if len(value) != 6 or not value.isdigit():
        raise ValueError("Date must contain six digits.")

    year = int(value[0:2])
    month = int(value[2:4])
    day = int(value[4:6])

    if is_expiry:
        full_year = 2000 + year
    else:
        current_year = date.today().year % 100

        if year > current_year:
            full_year = 1900 + year
        else:
            full_year = 2000 + year

    parsed_date = date(full_year, month, day)

    return parsed_date.isoformat()

def parse_mrz(line1, line2):
    errors = []

    # Clean input
    line1 = line1.strip().upper()
    line2 = line2.strip().upper()

    # Validate basic MRZ structure
    try:
        line1, line2 = clean_and_validate_mrz(line1, line2)
    except ValueError as error:
        errors.extend(str(error).splitlines())

    # Check all five check digits when line 2 is valid
    if (
        len(line2) == 44
        and re.fullmatch(r"[A-Z0-9<]{44}", line2)
    ):
        validate_check_digits(line2, errors)

    # Stop extraction if line lengths or characters are invalid
    valid_line1 = (
        len(line1) == 44
        and re.fullmatch(r"[A-Z0-9<]{44}", line1)
    )

    valid_line2 = (
        len(line2) == 44
        and re.fullmatch(r"[A-Z0-9<]{44}", line2)
    )

    if not valid_line1 or not valid_line2:
        raise ValueError("\n".join(errors))

    # Extract names
    name_parts = line1[5:44].split("<<", 1)

    if len(name_parts) != 2:
        errors.append("MRZ name separator is missing.")
        surname = ""
        given_names = ""
    else:
        surname = " ".join(name_parts[0].split("<")).strip()
        given_names = " ".join(name_parts[1].split("<")).strip()

    full_name = f"{given_names} {surname}".strip()

    # Extract passport information
    passport_number = line2[0:9].rstrip("<")
    nationality = line2[10:13]
    issuing_country = line1[2:5]

    # Extract sex
    sex_value = line2[20]

    if sex_value in ("M", "F"):
        sex = sex_value
    elif sex_value == "<":
        sex = "X"
    else:
        sex = ""
        errors.append("Sex field contains an invalid value.")

    # Extract dates
    try:
        date_of_birth = parse_mrz_date(line2[13:19])
    except ValueError:
        date_of_birth = None
        errors.append("Date of birth is invalid.")

    try:
        passport_expiry_date = parse_mrz_date(
            line2[21:27],
            is_expiry=True,
        )
    except ValueError:
        passport_expiry_date = None
        errors.append("Passport expiry date is invalid.")

    # Extract personal number
    personal_number = line2[28:42].replace("<", "").strip()

    # Return all errors together
    if errors:
        raise ValueError("\n".join(errors))

    return {
        "surname": surname,
        "given_names": given_names,
        "full_name": full_name,
        "passport_number": passport_number,
        "nationality": nationality,
        "issuing_country": issuing_country,
        "date_of_birth": date_of_birth,
        "sex": sex,
        "passport_expiry_date": passport_expiry_date,
        "personal_number": personal_number,
    }