# **Scentice: FastAPI Backend Engine & Localized Checkout Blueprint**

This plan details the server-side architecture, validation pathways, API contracts, and Pakistani payment routing mechanisms.

## **1\. System Architecture & Endpoints**

The backend must run a fast, asynchronous FastAPI instance configured with robust endpoint routing.  
\[Frontend Request\]  
       │  
       ▼  
\[FastAPI Rate Limiting Middleware\]  
       │  
       ▼  
\[Pydantic Type & Security Validation\]  
       │  
       ▼  
\[Secure Database Logic Operations\]

### **A. Primary API Contracts**

* GET /api/perfumes \-\> Retrieves active catalog, prices in PKR, stock metrics, and CDN-hosted image urls.  
* POST /api/orders \-\> Processes checkout requests, runs pricing audits, saves customer logs, and generates a unique reference ID.  
* GET /api/orders/verify/{reference\_id} \-\> Allows users and the admin team to check order verification or delivery status (e.g., Pending, Verified, Shipped, Out for Delivery, Completed).

### **B. Severe Anti-Abuse Server-Side Validation**

To protect the checkout channel, the backend will perform these strict checks on any incoming order request:

1. **Price Sanitization:** The frontend only sends the product ID and quantity. The backend calculates the price using its own database. *Never* trust the checkout total sent directly by the browser (to prevent malicious users from hacking the price).  
2. **Order Volume Capping:** Restricts individual orders to a maximum of 10 bottles per checkout to stop competitor bots or fraudulent scalpers from holding inventory.  
3. **Pakistani Mobile Number Validator:** Runs a strict regex check (^(03)\[0-9\]{9}$) ensuring the phone number is a valid 11-digit Pakistani mobile line starting with 03 (essential for courier coordination).

## **2\. Pakistan-Localized Payment Routing Blueprint**

                     ┌─────────────── Checkout ──────────────┐  
                     │                                       │  
                     ▼                                       ▼  
            ┌─────────────────┐                     ┌─────────────────┐  
            │ Cash on Delivery│                     │ Mobile Wallets  │  
            └────────┬────────┘                     └────────┬────────┘  
                     │                                       │  
            (Requires manual)                        (Saves transaction)  
            (OTP/WhatsApp call)                      (ID or USSD push)

### **A. Cash on Delivery (COD) Workflow (Most Critical for Pakistan)**

* Because 85%+ of Pakistani buyers prefer COD, this pipeline must be fully automated.  
* Upon order submission, the backend marks the order status as Pending\_Verification.  
* An asynchronous task is triggered to notify the business admin via an automated WhatsApp API ping or email to coordinate a voice-confirmation call with the customer before shipping.

### **B. Mobile Wallet Systems (EasyPaisa & JazzCash)**

* **SOP 1: Manual Transfer with Verification Key:**  
  1. The checkout page displays Scentice's official Business EasyPaisa/JazzCash account details.  
  2. The customer transfers the total PKR amount using their wallet app.  
  3. The checkout form requires them to input their 11-digit mobile wallet number and the unique **3737 / 8558 Transaction ID (TxID)** received via SMS.  
  4. The backend stores this TxID under a Pending\_Manual\_Verification status queue for immediate administrative audit.  
* **SOP 2: Direct Push API Integration:**  
  * The backend initiates an API call to the EasyPaisa/JazzCash merchant gateway using the customer's phone number.  
  * This triggers a **USSD push popup** on the user's mobile screen, prompting them to securely enter their 4-digit or 5-digit PIN to process the payment in real-time.

### **C. Direct Bank Transfer (IBFT)**

* Shows official bank account parameters (e.g., Meezan Bank, Alfalah Bank, or HBL with complete IBAN details) for premium, high-value corporate gift orders.