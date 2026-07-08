# Scentice — Premium Pakistani Perfume E-Commerce

> *Every Scent Tells A Story*

## Quick Start

1. **Open PowerShell** in this folder (`c:\Users\mubas\Desktop\Scentice`)
2. **Run the startup script:**

```powershell
.\start.ps1
```

This will:
- Copy product images to the frontend folder
- Install Python dependencies (FastAPI, SQLAlchemy, etc.)
- Generate a secure encryption key
- Start the development server

3. **Open your browser** to [http://localhost:8000](http://localhost:8000)

## Manual Setup (if script doesn't work)

```powershell
# Install dependencies
pip install -r requirements.txt

# Copy images
Copy-Item -Path "images\generated\*" -Destination "frontend\images\" -Force

# Start server
cd backend
python main.py
```

## Project Structure

```
Scentice/
├── backend/
│   ├── main.py          # FastAPI app entry point
│   ├── database.py      # SQLAlchemy + SQLite config
│   ├── models.py        # ORM models (perfumes, orders, order_items)
│   ├── schemas.py       # Pydantic validation models
│   ├── security.py      # AES-256 encryption, sanitization
│   ├── seed.py          # Seeds 8 fragrances into database
│   └── routes/
│       ├── perfumes.py  # GET /api/perfumes
│       └── orders.py    # POST /api/orders, GET /api/orders/verify
├── frontend/
│   ├── index.html       # Main page
│   ├── css/styles.css   # Luxury Noir design system
│   ├── js/
│   │   ├── app.js       # Catalog, particles, filters
│   │   ├── cart.js      # Shopping cart drawer
│   │   ├── quiz.js      # Scent Finder Quiz
│   │   ├── checkout.js  # Checkout + order tracking
│   │   └── toast.js     # Toast notifications
│   └── images/          # Product images
├── requirements.txt
├── start.ps1            # One-click startup
└── README.md
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/perfumes` | Fetch perfume catalog |
| GET | `/api/provinces` | Province → City mapping |
| GET | `/api/shipping-info` | Shipping rates |
| POST | `/api/orders` | Place order (checkout) |
| GET | `/api/orders/verify/{ref}` | Track order status |

## Security Features

- AES-256 Fernet encryption on phone + address fields
- Server-side price recalculation (frontend prices never trusted)
- Input sanitization (XSS/injection prevention)
- Parameterized SQL queries (SQLAlchemy ORM)
- CORS whitelist, CSP, HSTS, X-Frame-Options headers
- Rate limiting (60 requests/minute)
- 10-bottle order volume cap
