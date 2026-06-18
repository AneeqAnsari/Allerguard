import React, { useEffect, useState } from 'react';
import { IoIosArrowRoundBack } from "react-icons/io";
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

function Cancel() {
  const location = useLocation();
  const navigate = useNavigate();
  const [consultationId, setConsultationId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const consultation_id = query.get('consultation_id');

    if (consultation_id) {
      setConsultationId(consultation_id);
      
      // Notify backend that payment was cancelled
      axios.get(`http://localhost:3000/payment-cancel?consultation_id=${consultation_id}`)
        .then((res) => {
          console.log("✅ Cancel page loaded");
          setLoading(false);
        })
        .catch((err) => {
          console.error("❌ Error loading cancel page:", err);
          setLoading(false);
        });
    } else {
      setLoading(false);
    }

    // Auto-redirect after 5 seconds
    const timer = setTimeout(() => {
      navigate('/consultations');
    }, 5000);

    return () => clearTimeout(timer);
  }, [location, navigate]);

  if (loading) {
    return (
      <div className='flex flex-col items-center justify-center h-screen text-black'>
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-red-600"></div>
        <p className='mt-4 font-poppinsLight'>Processing...</p>
      </div>
    );
  }

  return (
    <div className='flex relative flex-col items-center justify-center h-screen text-black bg-gradient-to-br from-red-50 to-pink-50'>
      <a href="/" className="w-[3vw]">
        <IoIosArrowRoundBack className="absolute top-10 left-10 text-[2.2vw] hover:text-red-600" />
      </a>
      <a href="/consultations" className="absolute right-10 top-12 font-poppinsMedium hover:text-red-600 w-[12vw]">
        Back to Consultations
      </a>

      <div className="text-red-500 text-8xl mb-6">❌</div>
      
      <h1 className='text-4xl font-poppinsMedium text-red-600'>Payment Cancelled</h1>
      <p className='mt-4 font-poppinsLight text-gray-700'>Your payment was cancelled.</p>
      
      {consultationId && (
        <div className='mt-6 bg-white px-6 py-3 rounded-lg shadow-sm'>
          <p className='font-poppinsLight text-sm text-gray-600'>Consultation ID</p>
          <p className='font-mono text-gray-800'>{consultationId}</p>
        </div>
      )}

      <div className='mt-8 flex gap-4'>
        <button 
          onClick={() => navigate('/consultations')}
          className='px-6 py-3 bg-red-600 text-white rounded-lg font-poppinsMedium hover:bg-red-700 transition-colors'
        >
          Try Again
        </button>
        <button 
          onClick={() => navigate('/profile')}
          className='px-6 py-3 bg-gray-200 text-gray-800 rounded-lg font-poppinsMedium hover:bg-gray-300 transition-colors'
        >
          Go to Profile
        </button>
      </div>

      <p className='mt-8 text-sm font-poppinsLight text-gray-500'>
        Redirecting to consultations in 5 seconds...
      </p>
    </div>
  );
}

export default Cancel;