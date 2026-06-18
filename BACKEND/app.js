// const express = require('express');
// const { createClient } = require('@supabase/supabase-js');
// const cors = require('cors');
// const bodyParser = require('body-parser');
// const crypto = require('crypto');
// require('dotenv').config();

// const app = express();
// const PORT = process.env.PORT || 3000;

// // Middleware
// app.use(cors());
// app.use(bodyParser.urlencoded({ extended: true }));
// app.use(bodyParser.json());

// // Initialize Supabase with SERVICE KEY (not anon key!)
// const supabase = createClient(
//   process.env.SUPABASE_URL,
//   process.env.SUPABASE_SERVICE_KEY // Important: Use service key, not anon key
// );

// // PayFast ITN (Instant Transaction Notification) webhook
// app.post('/api/payfast/notify', async (req, res) => {
//   try {
//     const data = req.body;
    
//     console.log('📩 PayFast webhook received:', {
//       payment_status: data.payment_status,
//       amount_gross: data.amount_gross,
//       custom_str1: data.custom_str1,
//       m_payment_id: data.m_payment_id
//     });

//     // Validate signature
//     const isValid = validatePayFastSignature(data, process.env.PAYFAST_PASSPHRASE);
    
//     if (!isValid) {
//       console.error('❌ Invalid PayFast signature');
//       return res.status(400).send('Invalid signature');
//     }

//     // Check payment status
//     if (data.payment_status === 'COMPLETE') {
//       const consultationId = data.custom_str1;

//       if (!consultationId) {
//         console.error('❌ No consultation ID provided');
//         return res.status(400).send('Missing consultation ID');
//       }

//       console.log(`✅ Payment COMPLETE for consultation: ${consultationId}`);

//       // Update payment status in Supabase
//       const { error } = await supabase
//         .from('consultations')
//         .update({
//           payment_status: 'paid',
//           updated_at: new Date().toISOString(),
//         })
//         .eq('consultation_id', consultationId);

//       if (error) {
//         console.error('❌ Database update error:', error);
//         return res.status(500).send('Database update failed');
//       }

//       console.log(`✅ Payment status updated in database for: ${consultationId}`);
//     }

//     res.status(200).send('OK');
//   } catch (error) {
//     console.error('❌ Webhook error:', error);
//     res.status(500).send('Internal server error');
//   }
// });

// // Success page
// app.get('/payment-success', (req, res) => {
//   const consultationId = req.query.consultation_id;
//   res.send(`
//     <!DOCTYPE html>
//     <html>
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>Payment Successful</title>
//         <style>
//           * { margin: 0; padding: 0; box-sizing: border-box; }
//           body {
//             font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
//             display: flex;
//             justify-content: center;
//             align-items: center;
//             min-height: 100vh;
//             background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
//           }
//           .container {
//             text-align: center;
//             background: white;
//             padding: 60px 40px;
//             border-radius: 20px;
//             box-shadow: 0 20px 60px rgba(0,0,0,0.3);
//             max-width: 500px;
//             width: 90%;
//           }
//           .success-icon {
//             font-size: 80px;
//             margin-bottom: 20px;
//             animation: bounceIn 0.8s;
//           }
//           @keyframes bounceIn {
//             0% { transform: scale(0); }
//             50% { transform: scale(1.2); }
//             100% { transform: scale(1); }
//           }
//           h1 {
//             color: #10B981;
//             font-size: 32px;
//             margin-bottom: 10px;
//           }
//           p {
//             color: #6B7280;
//             margin-bottom: 30px;
//             font-size: 16px;
//             line-height: 1.6;
//           }
//           .consultation-id {
//             background: #F3F4F6;
//             padding: 12px;
//             border-radius: 8px;
//             margin-bottom: 30px;
//             font-family: monospace;
//             color: #374151;
//             font-size: 14px;
//           }
//           .close-btn {
//             background: #667eea;
//             color: white;
//             border: none;
//             padding: 14px 40px;
//             border-radius: 10px;
//             font-size: 16px;
//             font-weight: 600;
//             cursor: pointer;
//             transition: all 0.3s;
//           }
//           .close-btn:hover {
//             background: #5568d3;
//             transform: translateY(-2px);
//             box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
//           }
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="success-icon">🎉</div>
//           <h1>Payment Successful!</h1>
//           <p>Your payment has been processed successfully. The consultation is now confirmed.</p>
//           ${consultationId ? `<div class="consultation-id">Consultation ID: ${consultationId}</div>` : ''}
//           <button class="close-btn" onclick="window.close()">Close Window</button>
//         </div>
//         <script>
//           // Auto close after 5 seconds
//           setTimeout(() => {
//             window.close();
//           }, 5000);
//         </script>
//       </body>
//     </html>
//   `);
// });

// // Cancel page
// app.get('/payment-cancel', (req, res) => {
//   res.send(`
//     <!DOCTYPE html>
//     <html>
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>Payment Cancelled</title>
//         <style>
//           * { margin: 0; padding: 0; box-sizing: border-box; }
//           body {
//             font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
//             display: flex;
//             justify-content: center;
//             align-items: center;
//             min-height: 100vh;
//             background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
//           }
//           .container {
//             text-align: center;
//             background: white;
//             padding: 60px 40px;
//             border-radius: 20px;
//             box-shadow: 0 20px 60px rgba(0,0,0,0.3);
//             max-width: 500px;
//             width: 90%;
//           }
//           .cancel-icon {
//             font-size: 80px;
//             margin-bottom: 20px;
//             animation: shakeX 0.8s;
//           }
//           @keyframes shakeX {
//             0%, 100% { transform: translateX(0); }
//             25% { transform: translateX(-10px); }
//             75% { transform: translateX(10px); }
//           }
//           h1 {
//             color: #EF4444;
//             font-size: 32px;
//             margin-bottom: 10px;
//           }
//           p {
//             color: #6B7280;
//             margin-bottom: 30px;
//             font-size: 16px;
//           }
//           .close-btn {
//             background: #EF4444;
//             color: white;
//             border: none;
//             padding: 14px 40px;
//             border-radius: 10px;
//             font-size: 16px;
//             font-weight: 600;
//             cursor: pointer;
//           }
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="cancel-icon">❌</div>
//           <h1>Payment Cancelled</h1>
//           <p>Your payment was cancelled. You can try again or close this window.</p>
//           <button class="close-btn" onclick="window.close()">Close Window</button>
//         </div>
//       </body>
//     </html>
//   `);
// });

// // Health check
// app.get('/health', (req, res) => {
//   res.json({ 
//     status: 'ok', 
//     timestamp: new Date().toISOString(),
//     supabase: process.env.SUPABASE_URL ? 'configured' : 'missing'
//   });
// });

// // Signature validation function
// function validatePayFastSignature(data, passphrase) {
//   const { signature, ...params } = data;
  
//   // Create parameter string
//   const paramString = Object.keys(params)
//     .sort()
//     .map(key => `${key}=${encodeURIComponent(params[key]).replace(/%20/g, '+')}`)
//     .join('&');
  
//   // Add passphrase if provided
//   const stringWithPassphrase = passphrase 
//     ? `${paramString}&passphrase=${passphrase}` 
//     : paramString;
  
//   // Generate signature
//   const hash = crypto
//     .createHash('md5')
//     .update(stringWithPassphrase)
//     .digest('hex');
  
//   console.log('Signature validation:', {
//     received: signature,
//     calculated: hash,
//     match: hash === signature
//   });
  
//   return hash === signature;
// }

// app.listen(PORT, () => {
//   console.log(`🚀 Payment webhook server running on port ${PORT}`);
//   console.log(`📍 Webhook URL: http://localhost:${PORT}/api/payfast/notify`);
//   console.log(`✅ Success URL: http://localhost:${PORT}/payment-success`);
//   console.log(`❌ Cancel URL: http://localhost:${PORT}/payment-cancel`);
// });
// Add these routes to your React Router configuration
// Example: App.jsx or Routes.jsx

// import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
// import Success from './pages/Success';
// import Cancel from './pages/Cancel';
// // ... other imports

// function App() {
//   return (
//     <Router>
//       <Routes>
//         {/* Your existing routes */}
//         <Route path="/" element={<Home />} />
//         <Route path="/profile" element={<Profile />} />
//         <Route path="/consultations" element={<Consultations />} />
        
//         {/* PayFast payment routes */}
//         <Route path="/payment-success" element={<Success />} />
//         <Route path="/payment-cancel" element={<Cancel />} />
        
//         {/* ... other routes */}
//       </Routes>
//     </Router>
//   );
// }

// export default App;