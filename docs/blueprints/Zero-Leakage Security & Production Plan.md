# **Scentice: Zero-Leakage Security & Production Deployment Blueprint**

This plan details the security parameters, data protection policies, and deployment check-lists required to run Scentice safely in a live environment.

## **1\. Zero-Leakage Data Protection Policies**

Customer databases are prime targets for malicious actors. To protect Scentice and its customers, a zero-tolerance security framework must be enforced.  
       `[Raw Customer Data Input]`  
                   `│`  
                   `▼`  
  `[FastAPI Cryptographic Fernet Engine]`  
                   `│`  
                   `▼`  
  `[Secure AES-256 Encrypted Ciphertext]`  
                   `│`  
                   `▼`  
     `[Written to PostgreSQL Tables]`

### **A. Symmetric Cryptographic Encryption for PII**

* **The Problem:** If unauthorized actors gain access to the database tables, they can compromise the names, phone numbers, and home addresses of customers across Pakistan.  
* **The Shield:** Before saving data to the database, Scentice will encrypt highly sensitive Personally Identifiable Information (PII)—specifically the phone and address fields—using **AES-256 symmetric encryption (via Python's cryptography Fernet library)**.  
* **Operation:**  
  * The database only stores unreadable encrypted strings (ciphertext).  
  * The decryption key (ENCRYPTION\_KEY) is stored exclusively in secure environment variables, never in the source code or database.  
  * PII is decrypted only on-the-fly when authorized admin users generate shipping invoices.

### **B. Preventing SQL Injection & API Security Abuse**

* **Parameterized Queries Only:** Every database call must use parameterized queries (using SQLAlchemy or DB-API placeholders). Raw strings should *never* be concatenated directly into SQL execution lines.  
* **Form Input Sanitization:** Strip out HTML tags, JavaScript scripts, and unwanted characters from inputs before validation to prevent Cross-Site Scripting (XSS) or database manipulation.

## **2\. Infrastructure Security Configurations**

### **A. CORS Whitelist Policy**

Configure the FastAPI application to explicitly block unauthorized frontend origins. Only accept traffic from your secure verified web domain.  
`# Production Domain Whitelist Configuration`  
`ALLOWED_ORIGINS = [`  
    `"[https://scentice.pk](https://scentice.pk)",`  
    `"[https://www.scentice.pk](https://www.scentice.pk)",`  
`]`

### **B. Secure Response Headers Middleware**

The backend server must automatically append strict security headers to every response:

1. **Content-Security-Policy (CSP):** Blocks browsers from executing scripts, styles, or media from external unverified domains.  
2. **X-Frame-Options (DENY):** Prevents Clickjacking attacks by forbidding the website from being loaded inside unauthorized iframes on external pages.  
3. **Strict-Transport-Security (HSTS):** Enforces a mandatory secure HTTPS connection for all transactions across Pakistan's networks.

## **3\. Launch & Deployment Step-by-Step Checklist**

`Step 1: Code Freeze ──► Step 2: Key Generation ──► Step 3: Server Deploy ──► Step 4: Live Check`

* \[ \] **Step 1: Secure Environment Key Setup** Run a terminal script on your hosting server to generate a secure symmetric key: python \-c "from cryptography.fernet import Fernet; print(Fernet.generate\_key().decode())" Save this output as ENCRYPTION\_KEY in your production environments.  
* \[ \] **Step 2: Database Migration Execution** Connect the FastAPI server to your live PostgreSQL (Supabase or Neon) database. Run the migration script to safely create the perfumes, orders, and order\_items tables in the cloud environment.  
* \[ \] **Step 3: Frontend Deployment** Deploy your HTML/Tailwind frontend onto a fast Global CDN like Vercel or Netlify. This ensures lightning-fast loading speeds for users across all cities in Pakistan.  
* \[ \] **Step 4: Backend Service Deployment** Deploy your FastAPI server onto a developer-friendly cloud platform (such as Railway or Render). Set up your environment variables (DATABASE\_URL, ENCRYPTION\_KEY, CLOUDINARY\_URL) in the platform's dashboard settings.  
* \[ \] **Step 5: End-to-End Sandbox Transaction Audit** Execute a test checkout from Karachi or Lahore, select "EasyPaisa", complete a simulated transaction, verify that the order saves securely as ciphertext, and check that it decrypts perfectly on your administrative dashboard.