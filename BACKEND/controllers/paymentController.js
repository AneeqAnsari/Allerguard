import PaymentContext from '../services/payment/PaymentContext.js';

const paymentContext = new PaymentContext();


export const processPayment = async (req, res) => {
    try {
        const { paymentMethod, amount, customerData } = req.body;
        
        console.log('Payment request received:', { paymentMethod, amount, customerData });

        // Validate input
        if (!paymentMethod || !amount || !customerData) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: paymentMethod, amount, customerData'
            });
        }

        // Set the payment strategy based on user choice
        paymentContext.setStrategy(paymentMethod);

        // Process payment
        const result = await paymentContext.processPayment(amount, customerData);
        
        console.log('Payment result:', result);

        if (result.success) {
            return res.status(200).json({
                success: true,
                message: 'Payment processed successfully',
                data: result
            });
        } else {
            return res.status(400).json({
                success: false,
                message: 'Payment failed',
                error: result.error
            });
        }
    } catch (error) {
        console.error('Payment error:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Internal server error'
        });
    }
};


