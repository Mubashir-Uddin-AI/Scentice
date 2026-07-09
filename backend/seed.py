"""
Scentice Database Seeder
Populates perfumes, collections, reviews, and page contents.
Re-initializes tables to ensure all new columns exist.
"""

import json
from decimal import Decimal
from database import SessionLocal, engine, Base
from models import Perfume, Collection, Review, PageContent

# ---------------------------------------------------------------------------
# Initial Collections
# ---------------------------------------------------------------------------
COLLECTIONS_DATA = [
    {
        "name": "The Noir Series",
        "description": "Deep, powerful, and mysterious fragrances crafted with rich woods, amber, and exotic spices.",
        "image_url": "/static/images/hero_banner.png"
    },
    {
        "name": "The Floral Oasis",
        "description": "Enchanting bouquets of fresh hand-picked roses, jasmine, and sweet vanilla accords.",
        "image_url": "/static/images/gift_set.png"
    },
    {
        "name": "The Fresh Ascent",
        "description": "Vibrant citrus, crisp sea breeze, and aromatic herbs designed for an energizing daily trail.",
        "image_url": "/static/images/collection_lineup.png"
    }
]

# ---------------------------------------------------------------------------
# All 8 Fragrances
# ---------------------------------------------------------------------------
PERFUMES_DATA = [
    {
        "name": "Aura Oud",
        "scent_group": "Woody",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3500.00"),
        "top_note": "Saffron, Bergamot",
        "heart_note": "Agarwood, Rose Absolute",
        "base_note": "Amber, Sandalwood, Musk",
        "image_url": "/static/images/aura_oud.png",
        "image_url_2": "/static/images/warm_luxury_trio.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 9,
        "sillage_rating": 8,
        "collection_name": "The Noir Series"
    },
    {
        "name": "Millioms",
        "scent_group": "Spicy",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3200.00"),
        "top_note": "Blood Mandarin, Cinnamon",
        "heart_note": "Rose, Clove",
        "base_note": "Leather, Amber, Cashmeran",
        "image_url": "/static/images/millions.png",
        "image_url_2": "/static/images/fresh_trio.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 8,
        "sillage_rating": 9,
        "collection_name": "The Noir Series"
    },
    {
        "name": "Sassy",
        "scent_group": "Floral",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("2800.00"),
        "top_note": "Jasmine Sambac, Pear",
        "heart_note": "Tuberose, Orchid",
        "base_note": "Vanilla, White Musk, Cedarwood",
        "image_url": "/static/images/sassy.png",
        "image_url_2": "/static/images/floral_duo.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 7,
        "sillage_rating": 7,
        "collection_name": "The Floral Oasis"
    },
    {
        "name": "Flora",
        "scent_group": "Floral",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("2800.00"),
        "top_note": "Bulgarian Rose, Peony",
        "heart_note": "Jasmine, Lily of the Valley",
        "base_note": "Patchouli, Warm Musk, Benzoin",
        "image_url": "/static/images/flora.png",
        "image_url_2": "/static/images/floral_duo.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 8,
        "sillage_rating": 7,
        "collection_name": "The Floral Oasis"
    },
    {
        "name": "Destination",
        "scent_group": "Citrus",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3000.00"),
        "top_note": "Bergamot, Lemon Zest, Black Pepper",
        "heart_note": "Cardamom, Geranium",
        "base_note": "Vetiver, Tonka Bean, Driftwood",
        "image_url": "/static/images/destination.png",
        "image_url_2": "/static/images/fresh_trio.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 8,
        "sillage_rating": 8,
        "collection_name": "The Fresh Ascent"
    },
    {
        "name": "Signature",
        "scent_group": "Woody",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3500.00"),
        "top_note": "Green Apple, Mint, Juniper",
        "heart_note": "Cedarwood, Oakmoss",
        "base_note": "Sandalwood, Vetiver, White Amber",
        "image_url": "/static/images/signature.png",
        "image_url_2": "/static/images/warm_luxury_trio.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 8,
        "sillage_rating": 8,
        "collection_name": "The Fresh Ascent"
    },
    {
        "name": "Twin Gold",
        "scent_group": "Spicy",
        "intensity": "Extrait de Parfum",
        "price_pkr": Decimal("4500.00"),
        "top_note": "Gold Saffron, Elemi",
        "heart_note": "Oud, Damask Rose, Iris",
        "base_note": "Amber Resin, Labdanum, Musk",
        "image_url": "/static/images/twin_gold.png",
        "image_url_2": "/static/images/fresh_trio.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 10,
        "sillage_rating": 9,
        "collection_name": "The Noir Series"
    },
    {
        "name": "Imagination",
        "scent_group": "Citrus",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3000.00"),
        "top_note": "Sea Salt, Lime, Grapefruit",
        "heart_note": "Lavender, Aquatic Accord",
        "base_note": "Ambergris, Cedar, Blue Musk",
        "image_url": "/static/images/imagination.png",
        "image_url_2": "/static/images/fresh_trio.png",
        "image_url_3": "/static/images/gift_set.png",
        "longevity_rating": 7,
        "sillage_rating": 8,
        "collection_name": "The Fresh Ascent"
    }
]

# ---------------------------------------------------------------------------
# Initial Reviews
# ---------------------------------------------------------------------------
REVIEWS_DATA = {
    "Aura Oud": [
        {"customer_name": "Zubair K.", "rating": 5, "comment": "Absolutely beast mode oud! Stays on my clothes for 2 days. The saffron note is spectacular."},
        {"customer_name": "Ayesha M.", "rating": 4, "comment": "Very premium projection. Smells exactly like niche fragrances costing 40k. Perfect for winter evenings."}
    ],
    "Millioms": [
        {"customer_name": "Kamran A.", "rating": 5, "comment": "Stunning spicy opening. Gets so many compliments. Highly recommended!"},
        {"customer_name": "Sana H.", "rating": 4, "comment": "Bold and warm. Best budget choice for formal functions."}
    ],
    "Sassy": [
        {"customer_name": "Fatima Y.", "rating": 5, "comment": "Sweet vanilla dry-down. Very feminine and elegant. Loving it!"}
    ],
    "Flora": [
        {"customer_name": "Zara T.", "rating": 5, "comment": "Beautiful fresh rose scent. Perfect for day-wear. Will buy again!"}
    ],
    "Destination": [
        {"customer_name": "Farhan S.", "rating": 4, "comment": "A great office fragrance. Citrusy but with a nice woody base. Very clean."}
    ],
    "Signature": [
        {"customer_name": "Ali R.", "rating": 5, "comment": "Fresh apple opening with rich sandalwood base. Stays solid for 8+ hours."}
    ],
    "Twin Gold": [
        {"customer_name": "Mustafa G.", "rating": 5, "comment": "Best Extrait in Pakistan! The saffron and rose blend is hypnotic. Absolute masterpiece."},
        {"customer_name": "Nida B.", "rating": 5, "comment": "Pure luxury in a bottle. Lonely longevity. Smells royal."}
    ],
    "Imagination": [
        {"customer_name": "Hassan P.", "rating": 4, "comment": "Very fresh aquatic scent. Perfect for Lahore summers. Energizing."}
    ]
}

# ---------------------------------------------------------------------------
# Dynamic Page Contents
# ---------------------------------------------------------------------------
PAGES_DATA = [
    {
        "page_key": "about",
        "title": "About Scentice",
        "content_json": json.dumps({
            "story_title": "Every Scent Tells A Story",
            "paragraphs": [
                "Born in the heart of Pakistan, Scentice was created with a singular vision — to craft fragrances that don't just smell extraordinary, but tell a story. Your story.",
                "Each bottle is a testament to the art of perfumery. We source the world's finest ingredients — from Bulgarian Rose fields to the ancient Oud forests of Southeast Asia — and blend them into compositions that linger in memory long after you've left the room.",
                "Our signature 50ml bottles, with their iconic golden orb caps, are designed to be as visually stunning as the scents within. Because luxury isn't just about what you smell — it's about how you feel."
            ],
            "stats": [
                {"number": "8", "label": "Signature Scents"},
                {"number": "50ml", "label": "Premium Bottles"},
                {"number": "24h+", "label": "Lasting Power"}
            ],
            "founder_message": "Scentice is more than a luxury; it is an olfactive memoir of Pakistan's heritage combined with modern French craftsmanship."
        })
    },
    {
        "page_key": "contact",
        "title": "Contact Us",
        "content_json": json.dumps({
            "phone": "0316-1744253",
            "whatsapp": "923161744253",
            "instagram": "scentice.shop",
            "email": "support@scentice.pk",
            "address": "Showroom 12, Premium Mall, Gulberg III, Lahore, Pakistan",
            "timings": "Mon - Sat: 11:00 AM - 09:00 PM",
            "map_embed": "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3401.5544772186835!2d74.3487!3d31.5126!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzHCsDMwJzQ1LjQiTiA3NMKwMjAnNTUuMyJF!5e0!3m2!1sen!2spk!4v1620000000000!5m2!1sen!2spk"
        })
    },
    {
        "page_key": "policies",
        "title": "Our Policies",
        "content_json": json.dumps({
            "shipping": {
                "title": "Shipping Policy",
                "content": "We offer delivery across Pakistan. Orders above Rs. 5,000 qualify for free shipping. For orders below the threshold, a flat rate of Rs. 200 is charged. Standard delivery time is 2-4 working days for major cities (Karachi, Lahore, Islamabad) and 3-6 days for other regions."
            },
            "returns": {
                "title": "Exchange & Return Policy",
                "content": "Due to the intimate nature of personal fragrances, we only accept exchanges or returns for items that are damaged in transit or shipped incorrectly. Please inspect your order upon receipt and contact us via WhatsApp (0316-1744253) within 48 hours of delivery with photographic evidence."
            },
            "privacy": {
                "title": "Privacy & Security Policy",
                "content": "Your security is our priority. Customer checkout data, including names, phone numbers, and delivery addresses, are encrypted in transit and at rest using AES-256 Fernet cryptography. We do not store or process your banking/credit card credentials on our servers."
            }
        })
    }
]


def seed_database():
    """Drop and recreate all tables, then seed them."""
    print("[Scentice] Resetting database tables to apply schema...")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # 1. Seed Collections
        collections_map = {}
        for col_data in COLLECTIONS_DATA:
            collection = Collection(**col_data)
            db.add(collection)
            db.flush()
            collections_map[collection.name] = collection.id
        
        # 2. Seed Perfumes
        perfumes_map = {}
        for perf_data in PERFUMES_DATA:
            col_name = perf_data.pop("collection_name")
            collection_id = collections_map.get(col_name)
            
            perfume = Perfume(**perf_data, collection_id=collection_id)
            db.add(perfume)
            db.flush()
            perfumes_map[perfume.name] = perfume.id
            
        # 3. Seed Reviews
        for perf_name, reviews in REVIEWS_DATA.items():
            perf_id = perfumes_map.get(perf_name)
            if perf_id:
                for rev_data in reviews:
                    review = Review(**rev_data, perfume_id=perf_id)
                    db.add(review)

        # 4. Seed Page Contents
        for page_data in PAGES_DATA:
            page = PageContent(**page_data)
            db.add(page)

        db.commit()
        print("[SUCCESS] Database fully seeded with collections, perfumes, reviews, and page contents!")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Database seeding failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
