# **Scentice: Database Architecture & Media Storage Blueprint**

This plan details the structured relational tables, local-to-cloud migration paths, and the secure media hosting pipeline for custom perfume imagery.

## **1\. Database Evolution Pathway**

To ensure rapid development and hassle-free cloud migration, Scentice uses a **hybrid database model**:  
\[Development Phase\]                     \[Production Live Phase\]  
Local SQLite File (scentice.db)  ───►  Cloud PostgreSQL (Supabase / Neon)  
(Fast, zero-latency testing)            (High-availability, transactional SQL)

By leveraging an ORM or standard SQL database drivers, switching from SQLite to cloud PostgreSQL requires changing only one environment variable (DATABASE\_URL) without writing new backend code.

## **2\. Relational Database Schema Schema Specifications**

### **A. Table: perfumes (Product Repository)**

This table stores detailed attributes for every fragrance, focusing on the sensory pyramid.

| Field Name | Data Type | Key/Constraint | Description |
| :---- | :---- | :---- | :---- |
| id | INTEGER | Primary Key (Auto-increment) | Unique product identification number |
| name | VARCHAR(100) | Not Null | Scent name (e.g., "Khaas Oud", "Jasmine Royale") |
| scent\_group | VARCHAR(50) | Not Null | Olfactory family (Woody, Floral, Spicy, Citrus) |
| intensity | VARCHAR(50) | Not Null | Concentration rating (Eau de Parfum, Extrait) |
| price\_pkr | DECIMAL(10, 2\) | Not Null | Selling price in Pakistan Rupees |
| top\_note | VARCHAR(100) | Not Null | Initial sensory blast notes (e.g., Bergamot) |
| heart\_note | VARCHAR(100) | Not Null | The core identity notes (e.g., Jasmine) |
| base\_note | VARCHAR(100) | Not Null | Longevity dry-down notes (e.g., Agarwood) |
| image\_url | TEXT | Not Null | CDN link pointing to your custom product image |

### **B. Table: orders (Transaction Metadata)**

Stores customer purchases and verification logs.

| Field Name | Data Type | Key/Constraint | Description |
| :---- | :---- | :---- | :---- |
| id | INTEGER | Primary Key (Auto-increment) | Unique internal order index |
| order\_ref | VARCHAR(50) | Unique, Indexed | Format: SCT-KHI-\[HEX\] (e.g. SCT-KHI-4F2A9B) |
| customer\_name | VARCHAR(100) | Not Null | Full buyer name |
| phone | VARCHAR(15) | Not Null | Encrypted Pakistani mobile number |
| province | VARCHAR(50) | Not Null | Shipping province inside Pakistan |
| city | VARCHAR(50) | Not Null | Destination city |
| address | TEXT | Not Null | Encrypted complete shipping address |
| payment\_method | VARCHAR(50) | Not Null | COD, EasyPaisa, JazzCash, IBFT |
| total\_payable | DECIMAL(10, 2\) | Not Null | Subtotal \+ Shipping charges in PKR |
| status | VARCHAR(50) | Not Null | Pending\_Verify, Verified, Shipped, Delivered |
| created\_at | TIMESTAMP | DEFAULT Current | Exact transaction generation time |

### **C. Table: order\_items (Relational Link)**

Relates orders to multiple purchase items.

| Field Name | Data Type | Key/Constraint | Description |
| :---- | :---- | :---- | :---- |
| id | INTEGER | Primary Key | Link index |
| order\_id | INTEGER | Foreign Key \-\> orders.id | Associated order identifier |
| perfume\_id | INTEGER | Foreign Key \-\> perfumes.id | Selected perfume bottle |
| qty | INTEGER | Not Null | Quantity purchased |
| unit\_price | DECIMAL(10, 2\) | Not Null | Price of the bottle at the exact time of order |

## **3\. High-Resolution Custom Image CDN Pipeline**

Perfume websites depend on crystal-clear visual allure. Directly hosting heavy raw images on your backend server will slow down the site, resulting in lost sales.

* **Hosting Choice:** Use **Cloudinary** as your media CDN.  
* **Image Optimization Rules:**  
  1. **Format Auto-conversion:** Cloudinary automatically serves the light-weight .webp format on Chrome/Android and .avif on iOS/Safari, compressing your original images by up to 70% without losing quality.  
  2. **Smart Responsive Crop:** The CDN will dynamically crop your portrait shots using "g\_auto" (gravity auto-focus) to keep your physical perfume bottle centered on both wide desktop screens and slim mobile views.  
  3. **Local Dev Path Fallback:** If the Cloudinary network is ever disconnected, the backend falls back to local static paths (/static/images/your\_bottle.jpg) to guarantee uninterrupted uptime.