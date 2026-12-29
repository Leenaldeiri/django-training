COUNTRIES = {
    "EGY": "Egypt",
    "SAU": "Saudi Arabia",
    "JOR": "Jordan",
    "PAK": "Pakistan",
    "IDN": "Indonesia",
    "TUR": "Turkey",
    "MAR": "Morocco",
    "MYS": "Malaysia",
    "IND": "India",
    "BGD": "Bangladesh",
    "DZA": "Algeria",
    "TUN": "Tunisia",
    "IRQ": "Iraq",
    "NGA": "Nigeria",
    "GBR": "United Kingdom",
    "USA": "United States",
}


def get_country_name(code):
    if not code:
        return ""

    return COUNTRIES.get(code.upper(), code)