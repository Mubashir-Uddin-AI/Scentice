# **Scentice: Premium Frontend Architecture & Stitch Design Blueprint**

This plan details the visual language, dynamic UI elements, and localized client-side configurations required to build a luxury perfume shopping experience using Google Antigravity.

## **1\. Aesthetic Direction: Premium Luxury Noir**

A luxury perfume brand relies on mystery, sophistication, and sensory allure. The UI must match the look of premium global fragrance portals while maintaining ultra-fast loading speeds on Pakistani mobile networks.

### **A. Color Palette & Typography**

* **Base (Onyx Black):** \#0F0F0F (90% of the UI surface to create an immersive, high-end, dark luxury vibe).  
* **Accents (Satin Gold):** \#D4AF37 (used sparingly for active filters, premium borders, price highlights, and action buttons).  
* **Text (Pearl & Warm Ivory):** \#F9F6F0 (main headings) and \#A3A3A3 (subtext) to provide high contrast without causing eye strain.  
* **Typography:** \* *Headings:* Luxury Serif (*Playfair Display* or *Cormorant Garamond*) to establish heritage and luxury appeal.  
  * *Body/UI elements:* Clean Sans-Serif (*Plus Jakarta Sans* or *Inter*) to maintain optimal legibility on small mobile displays.

### **B. Custom Asset Display Rules**

Because you have your own high-quality product images, the frontend must display them in dedicated structural grids:

* **Grid Framework:** A responsive 1-column (mobile), 2-column (tablet), and 3-column (desktop) layout.  
* **Dynamic Visual FX:** Hovering over any perfume bottle should trigger a subtle zoom transition (50\\text{ms} duration) or show an alternate angle of the perfume (e.g., showing the bottle cap engraving or the luxury box packaging).  
* **Background Overlays:** All images should be loaded inside container boxes utilizing a subtle gold gradient boundary with a light backdrop blur (backdrop-filter: blur(10px)).

## **2\. Dynamic Interactive Components**

### **A. Scent Finder Quiz (Stitch Design Flow)**

This element helps the customer discover their signature perfume through a luxurious, conversational step-by-step modal.

1. **Step 1: The Occasion / Vibe**  
   * *Options:* Evening Gala / Special Events, Office / Professional Wear, Casual Day / Fresh Outings.  
2. **Step 2: Note Preferences**  
   * *Options:* Earthy & Rich (Oud, Sandalwood), Floral & Sweet (Jasmine, Rose, Vanilla), Citrus & Fresh (Bergamot, Sea salt).  
3. **Step 3: Intensity & Sillage**  
   * *Options:* Beast Mode (last 24+ hours, heavy projection), Moderate Trail (subtle, clean, and elegant).  
4. **Logic Output:** \* The frontend runs a client-side matching algorithm against the loaded database inventory and immediately serves a personalized recommendation card with an immediate "Add to Cart" button.

### **B. Sliding Shopping Cart & Localized Checkout UI**

* **Smooth Cart Drawer:** A sliding canvas from the right. It maintains items in local memory so that if the user refreshes, their luxury selection isn't lost.  
* **Interactive Free Shipping Bar:** Displays a visual progress bar indicating how much more the user needs to spend in PKR to unlock free shipping (e.g., *"Add Rs. 1,200 more to unlock Free Delivery across Pakistan"*).  
* **Localized Pakistani Address Form:**  
  * *Province Dropdown:* Punjab, Sindh, Khyber Pakhtunkhwa (KPK), Balochistan, Islamabad Capital Territory, Gilgit-Baltistan, Azad Kashmir.  
  * *Dynamic City Mapping:* Selecting a province automatically updates the "City" dropdown (e.g., Selecting Sindh shows Karachi, Hyderabad, Sukkur, Larkana, etc.) to prevent manual typing errors that delay courier shipments.

## **3\. UI Performance Optimization**

* **Zero Layout Shift (CLS):** Every image element must have predefined aspect-ratio boxes (e.g., aspect-\[4/5\]) to prevent layout shifts as custom product photos load over mobile networks.  
* **No Alerts:** All warnings, order confirmations, and cart additions must use custom floating toasts (located at the bottom-right on desktop, top-center on mobile) instead of generic web alerts.