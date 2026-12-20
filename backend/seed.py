"""
Scentice Database Seeder
Idempotently populates perfumes, collections, reviews, and CMS layouts.
Use `python seed.py --reset` in development to explicitly drop and recreate tables.
"""

import argparse
import json
from decimal import Decimal
from database import SessionLocal, engine, Base, ensure_perfumes_description_column
from models import (
    Perfume, Collection, Review, PageContent,
    Page, ComponentRegistry, PageComponent, NavigationLink, DesignToken
)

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
        "description": "Aura Oud is an architectural study in rare dark agarwood, glowing saffron threads, and charred sandalwood. Opening with a luminous flash of golden spice and bergamot, it settles into velvet Damask rose before anchoring in resinous amber and obsidian woods.",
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
        "name": "Millions",
        "scent_group": "Spicy",
        "intensity": "Eau de Parfum",
        "price_pkr": Decimal("3200.00"),
        "description": "Bold, theatrical, and unapologetically warm, Millions strikes with sun-ripened blood mandarin and crushed Ceylon cinnamon. A spiced rose and clove heart deepens into supple leather, ambergris, and smooth cashmeran that commands late-night rooms.",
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
        "description": "Sassy captures the poise of twilight white florals against sheer skin musk. Crisp orchard pear and jasmine sambac awaken into creamy tuberose and nocturnal orchid, leaving a soft yet persistent ribbon of vanilla bean and pale cedarwood.",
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
        "description": "An opulent botanical atrium distilled into 50ml glass. Flora unfolds with morning-picked Bulgarian rose petals and silk peony, blooming into jasmine and lily of the valley before resting upon warm benzoin, patchouli, and skin-soft musk.",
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
        "description": "Precision-blended for effortless composure from dawn briefings to evening flights. Zesty Calabrian bergamot, lemon peel, and cracked black pepper transition into aromatic cardamom and geranium, grounded by dry Haitian vetiver, tonka bean, and salted driftwood.",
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
        "description": "Signature balances kinetic freshness with unmistakable authority. A chilled opening of green apple, crushed mint, and wild juniper berries deepens into rugged cedarwood and oakmoss, drying down to creamy sandalwood, smoky vetiver, and white amber.",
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
        "description": "Our highest-concentration Extrait de Parfum, aged for hypnotic density and trail. Luminous gold saffron and elemi resin wrap around sacred oud and crimson Damask rose, crystallizing into molten amber resin, labdanum, and radiant musk.",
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
        "description": "Engineered to cut cleanly through warm Pakistani summers with crystalline clarity. Sparkling lime, pink grapefruit, and Atlantic sea salt glide into wild lavender and a cool aquatic breeze, supported by mineral ambergris, white cedar, and blue musk.",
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
    "Millions": [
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
            "address": "Latifabad, Hyderabad, Pakistan",
            "timings": "Mon - Sat: 11:00 AM - 09:00 PM"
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

COMPONENTS_REGISTRY_DATA = [
    {
        "name": "HERO",
        "description": "Hero section with background image, title, tagline, and call-to-action buttons.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Hero Section",
            "type": "object",
            "properties": {
                "tagline": { "type": "string", "title": "Tagline Accent Text", "default": "Every Scent Tells A Story" },
                "title": { "type": "string", "title": "Main Heading Title", "default": "Discover Your Signature Scent" },
                "subtitle": { "type": "string", "title": "Description Paragraph", "default": "Hand-crafted luxury fragrances." },
                "image_url": { "type": "string", "title": "Background Image URL", "default": "/static/images/hero_banner.png" },
                "show_particles": { "type": "boolean", "title": "Enable Gold Floating Particles", "default": True },
                "primary_btn_label": { "type": "string", "title": "Primary Button Label", "default": "Explore Collection" },
                "primary_btn_link": { "type": "string", "title": "Primary Button Link", "default": "#collection" },
                "secondary_btn_label": { "type": "string", "title": "Secondary Button Label", "default": "Find Your Scent" },
                "secondary_btn_link": { "type": "string", "title": "Secondary Button Link", "default": "#quiz-section" }
            },
            "required": ["title", "image_url"]
        })
    },
    {
        "name": "GRID",
        "description": "Olfactory Grid section displaying a collection or list of perfumes.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Olfactory Grid Section",
            "type": "object",
            "properties": {
                "tagline": { "type": "string", "title": "Grid Section Tagline", "default": "THE COLLECTION" },
                "title": { "type": "string", "title": "Grid Section Heading", "default": "Luxury Fragrances" },
                "description": { "type": "string", "title": "Introductory Text", "default": "Each bottle is a physical artifact." },
                "data_source": { "type": "string", "title": "Dynamic Data Model", "enum": ["perfumes", "collections"], "default": "perfumes" },
                "show_filters": { "type": "boolean", "title": "Render Scent Family Filters", "default": True },
                "max_items": { "type": "integer", "title": "Maximum Quantity to Display", "default": 8 }
            },
            "required": ["title", "data_source"]
        })
    },
    {
        "name": "BANNER",
        "description": "Full-width image banner showcasing marketing or collections.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Full-Width Showcase Banner",
            "type": "object",
            "properties": {
                "image_url": { "type": "string", "title": "Image Asset URL", "default": "/static/images/collection_lineup.png" },
                "alt_text": { "type": "string", "title": "Accessibility Alt Text", "default": "Scentice collection lineup" },
                "link_url": { "type": "string", "title": "Redirect Target Link (Optional)", "default": "" },
                "height_class": { "type": "string", "title": "Height Constraint Class", "enum": ["h-auto", "h-64", "h-80", "h-96"], "default": "h-auto" }
            },
            "required": ["image_url"]
        })
    },
    {
        "name": "QUIZ",
        "description": "Scent Finder Quiz teaser section.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Scent Finder Quiz",
            "type": "object",
            "properties": {
                "title": { "type": "string", "title": "Section Title", "default": "Find Your Signature Scent" },
                "subtitle": { "type": "string", "title": "Section Subtitle", "default": "Answer 4 simple questions and we'll match you with your perfect fragrance." },
                "button_label": { "type": "string", "title": "Button Label", "default": "Start the Quiz" }
            },
            "required": ["title", "button_label"]
        })
    },
    {
        "name": "STORY",
        "description": "Story section describing brand history and features stats.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Story Section",
            "type": "object",
            "properties": {
                "story_title": { "type": "string", "title": "Story Title", "default": "Every Scent Tells A Story" },
                "paragraphs": {
                    "type": "array",
                    "title": "Story Paragraphs",
                    "items": { "type": "string" },
                    "default": [
                        "Born in the heart of Pakistan, Scentice was created with a singular vision — to craft fragrances that don't just smell extraordinary, but tell a story. Your story.",
                        "Each bottle is a testament to the art of perfumery. We source the world's finest ingredients — from Bulgarian Rose fields to the ancient Oud forests of Southeast Asia — and blend them into compositions that linger in memory long after you've left the room.",
                        "Our signature 50ml bottles, with their iconic golden orb caps, are designed to be as visually stunning as the scents within. Because luxury isn't just about what you smell — it's about how you feel."
                    ]
                },
                "stats": {
                    "type": "array",
                    "title": "Statistics",
                    "items": {
                        "type": "object",
                        "properties": {
                            "number": { "type": "string", "title": "Number/Value" },
                            "label": { "type": "string", "title": "Label" }
                        },
                        "required": ["number", "label"]
                    },
                    "default": [
                        {"number": "8", "label": "Signature Scents"},
                        {"number": "50ml", "label": "Premium Bottles"},
                        {"number": "24h+", "label": "Lasting Power"}
                    ]
                },
                "founder_message": { "type": "string", "title": "Founder Message", "default": "Scentice is more than a luxury; it is an olfactive memoir of Pakistan's heritage combined with modern French craftsmanship." },
                "items": {
                    "type": "array",
                    "title": "Story Chapters / Products Showcase",
                    "items": {
                        "type": "object",
                        "properties": {
                            "title": { "type": "string", "title": "Item Title" },
                            "subtitle": { "type": "string", "title": "Item Subtitle" },
                            "description": { "type": "string", "title": "Item Description" },
                            "image_url": { "type": "string", "title": "Image URL" }
                        },
                        "required": ["title", "description"]
                    },
                    "default": []
                }
            },
            "required": ["story_title", "founder_message"]
        })
    },
    {
        "name": "CONTACT",
        "description": "Timings, dispatch location, and links for phone, whatsapp, instagram, and email.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Contact Section",
            "type": "object",
            "properties": {
                "phone": { "type": "string", "title": "Phone", "default": "0316-1744253" },
                "whatsapp": { "type": "string", "title": "WhatsApp Link", "default": "923161744253" },
                "instagram": { "type": "string", "title": "Instagram Username", "default": "scentice.shop" },
                "email": { "type": "string", "title": "Email Address", "default": "support@scentice.pk" },
                "address": { "type": "string", "title": "Location / Dispatch Address", "default": "Latifabad, Hyderabad, Pakistan" },
                "timings": { "type": "string", "title": "Operating Timings", "default": "Mon - Sat: 11:00 AM - 09:00 PM" }
            },
            "required": ["phone", "whatsapp", "address", "timings"]
        })
    },
    {
        "name": "POLICIES",
        "description": "Renders interactive policy tabs for shipping, returns, and privacy policies.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Policies Section",
            "type": "object",
            "properties": {
                "shipping_title": { "type": "string", "title": "Shipping Policy Title", "default": "Shipping Policy" },
                "shipping_content": { "type": "string", "title": "Shipping Policy Content", "default": "We offer delivery across Pakistan. Orders above Rs. 5,000 qualify for free shipping. For orders below the threshold, a flat rate of Rs. 200 is charged. Standard delivery time is 2-4 working days for major cities (Karachi, Lahore, Islamabad) and 3-6 days for other regions." },
                "returns_title": { "type": "string", "title": "Returns Policy Title", "default": "Exchange & Return Policy" },
                "returns_content": { "type": "string", "title": "Returns Policy Content", "default": "Due to the intimate nature of personal fragrances, we only accept exchanges or returns for items that are damaged in transit or shipped incorrectly. Please inspect your order upon receipt and contact us via WhatsApp (0316-1744253) within 48 hours of delivery with photographic evidence." },
                "privacy_title": { "type": "string", "title": "Privacy Policy Title", "default": "Privacy & Security Policy" },
                "privacy_content": { "type": "string", "title": "Privacy Policy Content", "default": "Your security is our priority. Customer checkout data, including names, phone numbers, and delivery addresses, are encrypted in transit and at rest using AES-256 Fernet cryptography. We do not store or process your banking/credit card credentials on our servers." }
            },
            "required": ["shipping_title", "shipping_content", "returns_title", "returns_content", "privacy_title", "privacy_content"]
        })
    },
    {
        "name": "TRACK_ORDER",
        "description": "Renders an input form allowing customers to track order status dynamically.",
        "schema_json": json.dumps({
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Track Order Section",
            "type": "object",
            "properties": {
                "title": { "type": "string", "title": "Title", "default": "Track Your Order" },
                "subtitle": { "type": "string", "title": "Subtitle/Description", "default": "Enter your order reference number (e.g. ORD-XXXXXX) to check the current delivery status." },
                "placeholder": { "type": "string", "title": "Input Placeholder", "default": "ORD-XXXXXX" },
                "button_label": { "type": "string", "title": "Button Label", "default": "Track Order" }
            },
            "required": ["title", "button_label"]
        })
    }
]

PAGES_RELATIONAL_DATA = [
    {
        "route": "/",
        "title": "Scentice Storefront",
        "seo_description": "Hand-crafted luxury fragrances from Pakistan's finest perfume house.",
        "seo_keywords": "scentice, perfume, luxury, oud, amber",
        "is_published": True,
        "components": [
            {
                "component_name": "HERO",
                "sort_order": 10,
                "is_active": True,
                "content": {
                    "tagline": "Every Scent Tells A Story",
                    "title": "Discover Your\nSignature Scent",
                    "subtitle": "Hand-crafted luxury fragrances from Pakistan's finest perfume house. Engineered with premium ingredients for an unforgettable impression.",
                    "image_url": "/static/images/hero_banner.png",
                    "show_particles": True,
                    "primary_btn_label": "Explore Collection",
                    "primary_btn_link": "#collection",
                    "secondary_btn_label": "Find Your Scent",
                    "secondary_btn_link": "#quiz-section"
                }
            },
            {
                "component_name": "GRID",
                "sort_order": 20,
                "is_active": True,
                "content": {
                    "tagline": "THE COLLECTION",
                    "title": "Luxury Fragrances",
                    "description": "Each bottle is a physical artifact. Crafted with the world's finest essential oils, designed for those who refuse to blend in.",
                    "data_source": "perfumes",
                    "show_filters": True,
                    "max_items": 8
                }
            },
            {
                "component_name": "QUIZ",
                "sort_order": 25,
                "is_active": True,
                "content": {
                    "title": "Find Your Signature Scent",
                    "subtitle": "Answer 4 simple questions and we'll match you with your perfect fragrance. It takes less than 30 seconds.",
                    "button_label": "Start the Quiz"
                }
            },
            {
                "component_name": "BANNER",
                "sort_order": 30,
                "is_active": True,
                "content": {
                    "image_url": "/static/images/collection_lineup.png",
                    "alt_text": "Complete Scentice perfume collection lineup",
                    "link_url": "#collection",
                    "height_class": "h-auto"
                }
            },
            {
                "component_name": "STORY",
                "sort_order": 40,
                "is_active": True,
                "content": {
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
                    "founder_message": "Scentice is more than a luxury; it is an olfactive memoir of Pakistan's heritage combined with modern French craftsmanship.",
                    "items": [
                        {
                            "title": "Aura Oud — The Spirit of the East",
                            "subtitle": "Signature Oud Blend",
                            "description": "Our signature woody creation. A rich composition of precious saffron, Bulgarian rose absolute, and deep agarwood base notes, offering a room-filling longevity and projection.",
                            "image_url": "/static/images/aura_oud.png"
                        },
                        {
                            "title": "Sassy — Elegant Floral Harmony",
                            "subtitle": "Sensual Floral Oasis",
                            "description": "A fresh and captivating scent. Exquisite jasmine sambac and sweet pear top notes unfold into a delicate tuberose heart, resting on a base of warm vanilla and white musk.",
                            "image_url": "/static/images/sassy.png"
                        },
                        {
                            "title": "Millions — Beast Mode Spice",
                            "subtitle": "Intense Woody Spicy",
                            "description": "An intense, room-filling signature fragrance. A bold blend of blood mandarin, warm cinnamon spice, clove, and rich leather base notes.",
                            "image_url": "/static/images/millions.png"
                        }
                    ]
                }
            }
        ]
    },
    {
        "route": "/about",
        "title": "About Scentice",
        "seo_description": "Our journey and commitment to olfactive craftsmanship.",
        "seo_keywords": "scentice story, fragrance house, craft perfumery",
        "is_published": True,
        "components": [
            {
                "component_name": "STORY",
                "sort_order": 10,
                "is_active": True,
                "content": {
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
                    "founder_message": "Scentice is more than a luxury; it is an olfactive memoir of Pakistan's heritage combined with modern French craftsmanship.",
                    "items": [
                        {
                            "title": "Aura Oud — The Spirit of the East",
                            "subtitle": "Signature Oud Blend",
                            "description": "Our signature woody creation. A rich composition of precious saffron, Bulgarian rose absolute, and deep agarwood base notes, offering a room-filling longevity and projection.",
                            "image_url": "/static/images/aura_oud.png"
                        },
                        {
                            "title": "Sassy — Elegant Floral Harmony",
                            "subtitle": "Sensual Floral Oasis",
                            "description": "A fresh and captivating scent. Exquisite jasmine sambac and sweet pear top notes unfold into a delicate tuberose heart, resting on a base of warm vanilla and white musk.",
                            "image_url": "/static/images/sassy.png"
                        },
                        {
                            "title": "Millions — Beast Mode Spice",
                            "subtitle": "Intense Woody Spicy",
                            "description": "An intense, room-filling signature fragrance. A bold blend of blood mandarin, warm cinnamon spice, clove, and rich leather base notes.",
                            "image_url": "/static/images/millions.png"
                        }
                    ]
                }
            }
        ]
    },
    {
        "route": "/contact",
        "title": "Contact Scentice",
        "seo_description": "Get in touch with Scentice concierge for fragrance advice, order inquiries, and nationwide delivery.",
        "seo_keywords": "contact scentice, support, hyderabad, concierge, phone, whatsapp",
        "is_published": True,
        "components": [
            {
                "component_name": "CONTACT",
                "sort_order": 10,
                "is_active": True,
                "content": {
                    "phone": "0316-1744253",
                    "whatsapp": "923161744253",
                    "instagram": "scentice.shop",
                    "email": "support@scentice.pk",
                    "address": "Latifabad, Hyderabad, Pakistan",
                    "timings": "Mon - Sat: 11:00 AM - 09:00 PM"
                }
            }
        ]
    },
    {
        "route": "/policies",
        "title": "Policies",
        "seo_description": "Review shipping, exchange, and privacy policies.",
        "seo_keywords": "refund, exchange, shipping fee, privacy",
        "is_published": True,
        "components": [
            {
                "component_name": "POLICIES",
                "sort_order": 10,
                "is_active": True,
                "content": {
                    "shipping_title": "Shipping Policy",
                    "shipping_content": "We offer delivery across Pakistan. Orders above Rs. 5,000 qualify for free shipping. For orders below the threshold, a flat rate of Rs. 200 is charged. Standard delivery time is 2-4 working days for major cities (Karachi, Lahore, Islamabad) and 3-6 days for other regions.",
                    "returns_title": "Exchange & Return Policy",
                    "returns_content": "Due to the intimate nature of personal fragrances, we only accept exchanges or returns for items that are damaged in transit or shipped incorrectly. Please inspect your order upon receipt and contact us via WhatsApp (0316-1744253) within 48 hours of delivery with photographic evidence.",
                    "privacy_title": "Privacy & Security Policy",
                    "privacy_content": "Your security is our priority. Customer checkout data, including names, phone numbers, and delivery addresses, are encrypted in transit and at rest using AES-256 Fernet cryptography. We do not store or process your banking/credit card credentials on our servers."
                }
            }
        ]
    },
    {
        "route": "/collections",
        "title": "Our Full Olfactory Collection",
        "seo_description": "Explore Scentice's complete range of luxury fragrances, including Woody, Floral, and Spicy collections.",
        "seo_keywords": "luxury perfumes, pakistani fragrance house, collections, oud, floral perfume",
        "is_published": True,
        "components": [
            {
                "component_name": "GRID",
                "sort_order": 10,
                "is_active": True,
                "content": {
                    "tagline": "THE BOUTIQUE",
                    "title": "Our Full Olfactory Collection",
                    "description": "Indulge your senses with our complete lineup of hand-crafted signature fragrances. Each formulation is aged to perfection to ensure maximum sillage and lasting power.",
                    "show_filters": True
                }
            }
        ]
    }
]

DESIGN_TOKENS_DATA = [
    {"token_group": "colors", "token_key": "background_color", "token_value": "#FAF8F5", "description": "Global page background color"},
    {"token_group": "colors", "token_key": "primary_color", "token_value": "#1C1917", "description": "Primary text/accent color"},
    {"token_group": "colors", "token_key": "secondary_color", "token_value": "#D97706", "description": "Gold highlight color"},
    {"token_group": "fonts", "token_key": "font_family_serif", "token_value": "'Playfair Display', Georgia, serif", "description": "Heading font family"},
    {"token_group": "fonts", "token_key": "font_family_sans", "token_value": "'Inter', system-ui, sans-serif", "description": "Body font family"},
    {"token_group": "dimensions", "token_key": "container_max_width", "token_value": "1200px", "description": "Maximum width for container elements"},
    {"token_group": "dimensions", "token_key": "border_radius_stitch", "token_value": "8px", "description": "Button and input border radius"}
]

NAVIGATION_LINKS_DATA = [
    # Header
    {"label": "Home", "url": "/", "menu_type": "header", "sort_order": 1, "is_active": True},
    {"label": "Collections", "url": "#collection", "menu_type": "header", "sort_order": 2, "is_active": True},
    {"label": "Our Story", "url": "/about", "menu_type": "header", "sort_order": 3, "is_active": True},
    {"label": "Contact", "url": "/contact", "menu_type": "header", "sort_order": 4, "is_active": True},
    # Footer Quick Links
    {"label": "Shop", "url": "/#collection", "menu_type": "footer_quick_links", "sort_order": 1, "is_active": True},
    {"label": "About Us", "url": "/about", "menu_type": "footer_quick_links", "sort_order": 2, "is_active": True},
    {"label": "Contact Us", "url": "/contact", "menu_type": "footer_quick_links", "sort_order": 3, "is_active": True},
    # Footer Policies
    {"label": "Return & Exchange", "url": "/policies", "menu_type": "footer_policies", "sort_order": 1, "is_active": True},
    {"label": "Shipping Policy", "url": "/policies", "menu_type": "footer_policies", "sort_order": 2, "is_active": True},
    {"label": "Privacy Policy", "url": "/policies", "menu_type": "footer_policies", "sort_order": 3, "is_active": True}
]


def seed_database():
    """Idempotently seed missing initial data without wiping existing rows."""
    ensure_perfumes_description_column()
    db = SessionLocal()
    try:
        # 1. Seed Collections
        collections_map = {c.name: c.id for c in db.query(Collection).all()}
        for col_data in COLLECTIONS_DATA:
            if col_data["name"] not in collections_map:
                collection = Collection(**col_data)
                db.add(collection)
                db.flush()
                collections_map[collection.name] = collection.id

        # 2. Seed Perfumes & safely fix legacy typo / missing descriptions
        existing_perfumes = db.query(Perfume).all()
        for existing in existing_perfumes:
            if existing.name == "Millioms":
                existing.name = "Millions"

        descriptions_by_name = {
            item["name"]: item.get("description")
            for item in PERFUMES_DATA
            if item.get("description")
        }
        for existing in existing_perfumes:
            if (not existing.description or not existing.description.strip()) and existing.name in descriptions_by_name:
                existing.description = descriptions_by_name[existing.name]

        perfumes_map = {p.name: p.id for p in existing_perfumes}
        newly_seeded_perfumes = set()
        for perf_data in PERFUMES_DATA:
            if perf_data["name"] not in perfumes_map:
                col_name = perf_data["collection_name"]
                collection_id = collections_map.get(col_name)
                perfume_fields = {k: v for k, v in perf_data.items() if k != "collection_name"}
                perfume = Perfume(**perfume_fields, collection_id=collection_id)
                db.add(perfume)
                db.flush()
                perfumes_map[perfume.name] = perfume.id
                newly_seeded_perfumes.add(perfume.name)

        # Clean up legacy typo & outdated copy in existing CMS JSON blobs
        _legacy_address = "Showroom 12, Premium Mall, Gulberg III, Lahore, Pakistan"
        _new_address = "Latifabad, Hyderabad, Pakistan"

        def _cleanup_legacy_json(raw_json: str) -> str:
            updated = (
                raw_json.replace("Millioms", "Millions")
                .replace(_legacy_address, _new_address)
                .replace("Answer 3 simple questions", "Answer 4 simple questions")
            )
            try:
                parsed = json.loads(updated)
                if isinstance(parsed, dict) and "map_embed" in parsed:
                    parsed.pop("map_embed", None)
                    updated = json.dumps(parsed)
            except ValueError:
                pass
            return updated

        for pc in db.query(PageComponent).all():
            if pc.content_json:
                pc.content_json = _cleanup_legacy_json(pc.content_json)
        for page_c in db.query(PageContent).all():
            if page_c.content_json:
                page_c.content_json = _cleanup_legacy_json(page_c.content_json)
        for reg in db.query(ComponentRegistry).all():
            if reg.schema_json:
                reg.schema_json = (
                    reg.schema_json
                    .replace(_legacy_address, _new_address)
                    .replace("Answer 3 simple questions", "Answer 4 simple questions")
                )

        # 3. Seed Reviews (only for newly seeded perfumes)
        for perf_name, reviews in REVIEWS_DATA.items():
            if perf_name in newly_seeded_perfumes:
                perf_id = perfumes_map.get(perf_name)
                if perf_id:
                    for rev_data in reviews:
                        review = Review(**rev_data, perfume_id=perf_id)
                        db.add(review)

        # 4. Seed Page Contents (legacy)
        existing_page_keys = {p.page_key for p in db.query(PageContent).all()}
        for page_data in PAGES_DATA:
            if page_data["page_key"] not in existing_page_keys:
                db.add(PageContent(**page_data))

        # 5. Seed Component Registry
        components_map = {c.name: c.id for c in db.query(ComponentRegistry).all()}
        for registry_data in COMPONENTS_REGISTRY_DATA:
            if registry_data["name"] not in components_map:
                comp = ComponentRegistry(**registry_data)
                db.add(comp)
                db.flush()
                components_map[comp.name] = comp.id

        # 6. Seed Pages & Page Components
        existing_routes = {p.route for p in db.query(Page).all()}
        for page_rel in PAGES_RELATIONAL_DATA:
            if page_rel["route"] not in existing_routes:
                page_obj = Page(
                    route=page_rel["route"],
                    title=page_rel["title"],
                    seo_description=page_rel.get("seo_description"),
                    seo_keywords=page_rel.get("seo_keywords"),
                    is_published=page_rel["is_published"],
                )
                db.add(page_obj)
                db.flush()

                for comp_item in page_rel["components"]:
                    comp_id = components_map.get(comp_item["component_name"])
                    if comp_id:
                        page_comp = PageComponent(
                            page_id=page_obj.id,
                            component_id=comp_id,
                            sort_order=comp_item["sort_order"],
                            content_json=json.dumps(comp_item["content"]),
                            is_active=comp_item["is_active"],
                        )
                        db.add(page_comp)

        # 7. Seed Design Tokens
        existing_token_keys = {t.token_key for t in db.query(DesignToken).all()}
        for token_data in DESIGN_TOKENS_DATA:
            if token_data["token_key"] not in existing_token_keys:
                db.add(DesignToken(**token_data))

        # 8. Seed Navigation Links (only if table is empty)
        if db.query(NavigationLink).count() == 0:
            for nav_data in NAVIGATION_LINKS_DATA:
                db.add(NavigationLink(**nav_data))

        db.commit()
        print("[SUCCESS] Database seed check complete.")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Database seeding failed: {e}")
        raise
    finally:
        db.close()


def reset_database():
    """Explicit dev-only reset: drop and recreate all tables, then seed."""
    print("[Scentice] Resetting database tables to apply schema (--reset)...")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    seed_database()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed Scentice database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Drop and recreate all tables before seeding (dev only).",
    )
    args = parser.parse_args()
    if args.reset:
        reset_database()
    else:
        seed_database()
