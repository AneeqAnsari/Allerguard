import { supabase } from '@/supabase';

export const updatePaymentStatus = async (
  consultationId: string, 
  status: 'paid' | 'pending' | 'refunded'
) => {
  try {
    const { error } = await supabase
      .from('consultations')
      .update({ 
        payment_status: status,
        updated_at: new Date().toISOString()
      })
      .eq('consultation_id', consultationId);

    if (error) {
      console.error('Error updating payment status:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('Update payment status error:', error);
    return { success: false, error: 'Failed to update payment status' };
  }
};

export const verifyPaymentWithPayFast = async (consultationId: string) => {
  // Poll the database to check if payment was confirmed
  let attempts = 0;
  const maxAttempts = 10;
  
  while (attempts < maxAttempts) {
    try {
      const { data, error } = await supabase
        .from('consultations')
        .select('payment_status')
        .eq('consultation_id', consultationId)
        .single();

      if (error) throw error;

      if (data.payment_status === 'paid') {
        return { success: true, paid: true };
      }

      // Wait 3 seconds before next check
      await new Promise(resolve => setTimeout(resolve, 3000));
      attempts++;
    } catch (error) {
      console.error('Verification error:', error);
      break;
    }
  }

  return { success: true, paid: false };
};