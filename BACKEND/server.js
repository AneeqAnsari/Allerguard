
const express = require("express");
const { createClient } = require("@supabase/supabase-js");
const cors = require("cors");
const bodyParser = require("body-parser");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);


const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  }
);


app.use(cors());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

app.use((req, res, next) => {
  console.log(`📨 ${req.method} ${req.path}`, {
    body: req.body,
    query: req.query,
  });
  next();
});


app.post("/api/stripe/create-session", async (req, res) => {
  const { consultationId, amount, userEmail } = req.body;

  // Hardcoded ngrok URL — update this when ngrok restarts
  const PUBLIC_URL = "https://4289-119-155-186-64.ngrok-free.app";

  if (!consultationId || !amount) {
    return res
      .status(400)
      .json({ error: "consultationId and amount are required" });
  }

  try {
    // ✅ Convert PKR to USD (1 PKR ≈ 0.0036 USD — update rate as needed)
    const PKR_TO_USD = 0.0036;
    const amountInUSD = parseFloat((amount * PKR_TO_USD).toFixed(2));
    const amountInCents = Math.round(amountInUSD * 100);

    console.log(
      `💱 PKR ${amount} → USD ${amountInUSD} → cents ${amountInCents}`
    );

    // Stripe minimum charge is 50 cents ($0.50)
    if (amountInCents < 50) {
      return res.status(400).json({
        error: `Amount too small for Stripe. Minimum is PKR ~140 (= $0.50 USD). You sent PKR ${amount}.`,
      });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      customer_email: userEmail,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Medical Consultation Fee",
              description: `PKR ${amount.toLocaleString()} (~$${amountInUSD} USD)`,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${PUBLIC_URL}/payment-success?consultation_id=${consultationId}&session_id={CHECKOUT_SESSION_ID}&gateway=stripe`,
      cancel_url: `${PUBLIC_URL}/payment-cancel?consultation_id=${consultationId}&gateway=stripe`,
      metadata: { consultationId },
    });

    console.log("✅ Stripe session created:", session.id);
    res.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error("❌ Stripe session error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

/* ===================================================
   💳 STRIPE - CONFIRM PAYMENT (no webhook needed)
=================================================== */
app.post("/api/stripe/confirm-payment", async (req, res) => {
  const { consultationId, sessionId } = req.body;

  if (!consultationId || !sessionId) {
    return res
      .status(400)
      .json({ error: "consultationId and sessionId are required" });
  }

  try {
    // Verify payment status directly with Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    console.log("🔍 Stripe session status:", session.payment_status);

    if (session.payment_status === "paid") {
      const { error } = await supabase
        .from("consultations")
        .update({
          payment_status: "paid",
          status: "confirmed",
          updated_at: new Date().toISOString(),
        })
        .eq("consultation_id", consultationId);

      if (error) {
        console.error("❌ Supabase update failed:", error);
        return res.status(500).json({ error: error.message });
      }

      console.log("✅ Stripe payment confirmed for:", consultationId);
      return res.json({ success: true, status: "paid" });
    }

    res.json({ success: false, status: session.payment_status });
  } catch (err) {
    console.error("❌ Confirm payment error:", err);
    res.status(500).json({ error: err.message });
  }
});

/* ===================================================
   ✅ PAYFAST WEBHOOK
=================================================== */
app.post("/api/payfast/notify", async (req, res) => {
  res.status(200).send("OK");

  try {
    const { payment_status, custom_str1 } = req.body;

    console.log("📩 PayFast Webhook:", {
      payment_status,
      consultation_id: custom_str1,
    });

    if (payment_status !== "COMPLETE" || !custom_str1) return;

    const { error } = await supabase
      .from("consultations")
      .update({
        payment_status: "paid",
        status: "confirmed",
        updated_at: new Date().toISOString(),
      })
      .eq("consultation_id", custom_str1);

    if (error) {
      console.error("❌ Supabase update failed:", error);
      return;
    }

    console.log("✅ PayFast payment confirmed for:", custom_str1);
  } catch (err) {
    console.error("❌ PayFast webhook error:", err);
  }
});

/* ===================================================
   ✅ SUCCESS PAGE
=================================================== */
app.get("/payment-success", (req, res) => {
  const gateway = req.query.gateway || "payfast";
  res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Payment Successful</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: linear-gradient(135deg, #667eea, #764ba2);
    }
    .card {
      background: white;
      padding: 50px;
      border-radius: 16px;
      text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      max-width: 400px;
      width: 90%;
    }
    h1 { color: #10B981; font-size: 24px; margin-bottom: 16px; }
    p { color: #6B7280; margin: 12px 0 24px; line-height: 1.5; }
    button {
      padding: 14px 30px;
      border-radius: 10px;
      border: none;
      background: #667eea;
      color: white;
      font-size: 16px;
      cursor: pointer;
      width: 100%;
    }
    button:hover { background: #5a67d8; }
  </style>
</head>
<body>
  <div class="card">
    <h1>🎉 Payment Successful</h1>
    <p>Paid via ${gateway === "stripe" ? "Stripe" : "PayFast"}.<br/>You can now close this window and return to the app.</p>
    <button onclick="window.close()">Close Window</button>
  </div>
</body>
</html>
  `);
});

/* ===================================================
   ❌ CANCEL PAGE
=================================================== */
app.get("/payment-cancel", (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Payment Cancelled</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: linear-gradient(135deg, #f093fb, #f5576c);
    }
    .card {
      background: white;
      padding: 50px;
      border-radius: 16px;
      text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      max-width: 400px;
      width: 90%;
    }
    h1 { color: #EF4444; font-size: 24px; margin-bottom: 16px; }
    p { color: #6B7280; margin: 12px 0 24px; line-height: 1.5; }
    button {
      padding: 14px 30px;
      border-radius: 10px;
      border: none;
      background: #EF4444;
      color: white;
      font-size: 16px;
      cursor: pointer;
      width: 100%;
    }
    button:hover { background: #dc2626; }
  </style>
</head>
<body>
  <div class="card">
    <h1>❌ Payment Cancelled</h1>
    <p>Your payment was cancelled.<br/>You can close this window and return to the app.</p>
    <button onclick="window.close()">Close Window</button>
  </div>
</body>
</html>
  `);
});

/* ===================================================
   🔍 HEALTH CHECK
=================================================== */
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    time: new Date().toISOString(),
    stripe: !!process.env.STRIPE_SECRET_KEY,
    supabase: !!process.env.SUPABASE_URL,
  });
});

/* -------------------- START SERVER -------------------- */
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`💳 Stripe Create Session: POST /api/stripe/create-session`);
  console.log(`✅ Stripe Confirm Payment: POST /api/stripe/confirm-payment`);
  console.log(`📩 PayFast Webhook:        POST /api/payfast/notify`);
  console.log(`✅ Success Page:           GET  /payment-success`);
  console.log(`❌ Cancel Page:            GET  /payment-cancel`);
  console.log(`🩺 Health Check:           GET  /health`);
});