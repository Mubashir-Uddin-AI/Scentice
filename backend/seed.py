"""
Scentice Database Seeder
Populates the perfumes table with all 8 Scentice fragrances.
Uses your actual product images from the generated/ folder.
"""

from decimal import Decimal
from database import SessionLocal, init_db
from models import Perfume


# All 8 Scentice fragrances with realistic scent profiles
PERFUMES_DATA = [
    {
        "name": "Aura Oud",
        "scent_group": "Woody",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3500.00"),
        "top_note": "Saffron, Bergamot",
        "heart_note": "Agarwood, Rose Absolute",
        "base_note": "Amber, Sandalwood, Musk",
        "image_url": "/static/images/aura_oud.png"
    },
    {
        "name": "Millioms",
        "scent_group": "Spicy",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3200.00"),
        "top_note": "Blood Mandarin, Cinnamon",
        "heart_note": "Rose, Clove",
        "base_note": "Leather, Amber, Cashmeran",
        "image_url": "/static/images/millions.png"
    },
    {
        "name": "Sassy",
        "scent_group": "Floral",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("2800.00"),
        "top_note": "Jasmine Sambac, Pear",
        "heart_note": "Tuberose, Orchid",
        "base_note": "Vanilla, White Musk, Cedarwood",
        "image_url": "/static/images/sassy.png"
    },
    {
        "name": "Flora",
        "scent_group": "Floral",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("2800.00"),
        "top_note": "Bulgarian Rose, Peony",
        "heart_note": "Jasmine, Lily of the Valley",
        "base_note": "Patchouli, Warm Musk, Benzoin",
        "image_url": "/static/images/flora.png"
    },
    {
        "name": "Destination",
        "scent_group": "Citrus",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3000.00"),
        "top_note": "Bergamot, Lemon Zest, Black Pepper",
        "heart_note": "Cardamom, Geranium",
        "base_note": "Vetiver, Tonka Bean, Driftwood",
        "image_url": "/static/images/destination.png"
    },
    {
        "name": "Signature",
        "scent_group": "Woody",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3500.00"),
        "top_note": "Green Apple, Mint, Juniper",
        "heart_note": "Cedarwood, Oakmoss",
        "base_note": "Sandalwood, Vetiver, White Amber",
        "image_url": "/static/images/signature.png"
    },
    {
        "name": "Twin Gold",
        "scent_group": "Spicy",
        "intensity": "Extrait de Parfum",
        "price_pkr": Decimal("4500.00"),
        "top_note": "Gold Saffron, Elemi",
        "heart_note": "Oud, Damask Rose, Iris",
        "base_note": "Amber Resin, Labdanum, Musk",
        "image_url": "/static/images/twin_gold.png"
    },
    {
        "name": "Imagination",
        "scent_group": "Citrus",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3000.00"),
        "top_note": "Sea Salt, Lime, Grapefruit",
        "heart_note": "Lavender, Aquatic Accord",
        "base_note": "Ambergris, Cedar, Blue Musk",
        "image_url": "/static/images/imagination.png"
    }
]


def seed_database():
    """Seed the perfumes table with all 8 Scentice fragrances."""
    init_db()
    db = SessionLocal()

    try:
        # Check if already seeded
        existing = db.query(Perfume).count()
        if existing > 0:
            print(f"[INFO] Database already has {existing} perfumes. Skipping seed.")
            return

        for perfume_data in PERFUMES_DATA:
            perfume = Perfume(**perfume_data)
            db.add(perfume)

        db.commit()
        print(f"[SUCCESS] Seeded {len(PERFUMES_DATA)} perfumes into the database.")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
