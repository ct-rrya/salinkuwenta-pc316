const functions = require('firebase-functions');
const admin = require('firebase-admin');
const sgMail = require('@sendgrid/mail');

admin.initializeApp();
sgMail.setApiKey(functions.config().sendgrid.key);

// Trigger when service request status changes
exports.sendServiceRequestEmail = functions.firestore
  .document('service_requests/{requestId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const requestId = context.params.requestId;

    // Only send email if status changed and email notifications are enabled
    if (before.status === after.status || !after.email_notifications) {
      return null;
    }

    try {
      // Get user data and email preferences
      const [userDoc, preferencesDoc] = await Promise.all([
        admin.firestore().collection('users').doc(after.resident_id).get(),
        admin.firestore().collection('email_preferences').doc(after.resident_id).get()
      ]);

      if (!userDoc.exists || !preferencesDoc.exists) {
        console.log('User or preferences not found');
        return null;
      }

      const userData = userDoc.data();
      const preferences = preferencesDoc.data();

      // Check if user wants this type of notification
      if (!shouldSendNotification(preferences, after.status)) {
        return null;
      }

      // Prepare email content
      const emailConfig = getEmailConfig(after, userData, requestId);
      
      const msg = {
        to: preferences.email || userData.email,
        from: {
          email: 'noreply@salinkuwenta.com',
          name: 'Barangay SalinKuwenta'
        },
        subject: emailConfig.subject,
        html: emailConfig.html,
        text: emailConfig.text
      };

      // Send email
      await sgMail.send(msg);

      // Log successful email
      await admin.firestore().collection('email_logs').add({
        user_id: after.resident_id,
        request_id: requestId,
        type: 'status_update',
        to_email: msg.to,
        from_status: before.status,
        to_status: after.status,
        sent_at: admin.firestore.FieldValue.serverTimestamp(),
        status: 'sent',
        service_name: after.service_name
      });

      console.log(`Email sent successfully for request ${requestId}`);
      return null;

    } catch (error) {
      console.error('Error sending email:', error);
      
      // Log failed email
      await admin.firestore().collection('email_logs').add({
        user_id: after.resident_id,
        request_id: requestId,
        type: 'status_update',
        to_email: preferences?.email || userData?.email,
        sent_at: admin.firestore.FieldValue.serverTimestamp(),
        status: 'failed',
        error: error.message,
        service_name: after.service_name
      });
      
      return null;
    }
  });

// Trigger when new service request is created
exports.sendRequestSubmissionEmail = functions.firestore
  .document('service_requests/{requestId}')
  .onCreate(async (snap, context) => {
    const requestData = snap.data();
    const requestId = context.params.requestId;

    if (!requestData.email_notifications) {
      return null;
    }

    try {
      const [userDoc, preferencesDoc] = await Promise.all([
        admin.firestore().collection('users').doc(requestData.resident_id).get(),
        admin.firestore().collection('email_preferences').doc(requestData.resident_id).get()
      ]);

      if (!userDoc.exists) return null;

      const userData = userDoc.data();
      const preferences = preferencesDoc.exists ? preferencesDoc.data() : { 
        notifyRequests: true,
        email: userData.email
      };

      if (!preferences.notifyRequests) return null;

      const emailConfig = getSubmissionEmailConfig(requestData, userData, requestId);
      
      const msg = {
        to: preferences.email || userData.email,
        from: {
          email: 'noreply@salinkuwenta.com',
          name: 'Barangay SalinKuwenta'
        },
        subject: emailConfig.subject,
        html: emailConfig.html,
        text: emailConfig.text
      };

      await sgMail.send(msg);

      // Log email
      await admin.firestore().collection('email_logs').add({
        user_id: requestData.resident_id,
        request_id: requestId,
        type: 'submission',
        to_email: msg.to,
        sent_at: admin.firestore.FieldValue.serverTimestamp(),
        status: 'sent',
        service_name: requestData.service_name
      });

      return null;

    } catch (error) {
      console.error('Error sending submission email:', error);
      return null;
    }
  });

// Helper functions
function shouldSendNotification(preferences, newStatus) {
  switch (newStatus) {
    case 'processing':
    case 'approved':
    case 'rejected':
      return preferences.notifyStatus !== false;
    case 'ready':
      return preferences.notifyCompletion !== false;
    default:
      return false;
  }
}

function getEmailConfig(requestData, userData, requestId) {
  const baseUrl = 'https://your-domain.com'; // Your actual domain
  
  const templates = {
    processing: {
      subject: `Your ${requestData.service_name} is Being Processed`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; color: #333; }
            .header { background: #0A400C; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; }
            .footer { background: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Barangay SalinKuwenta</h1>
          </div>
          <div class="content">
            <h2>Request Update</h2>
            <p>Dear <strong>${userData.full_name}</strong>,</p>
            <p>Your <strong>${requestData.service_name}</strong> request is now being processed by our staff.</p>
            <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0;">
              <p><strong>Request ID:</strong> ${requestId}</p>
              <p><strong>Purpose:</strong> ${requestData.purpose}</p>
              <p><strong>Status:</strong> <span style="color: #007bff;">PROCESSING</span></p>
            </div>
            <p>We will notify you once there are further updates.</p>
          </div>
          <div class="footer">
            <p>Barangay SalinKuwenta Official Notification</p>
            <p><a href="${baseUrl}">View Your Requests</a></p>
          </div>
        </body>
        </html>
      `,
      text: `Your ${requestData.service_name} is being processed. Request ID: ${requestId}`
    },
    ready: {
      subject: `Your ${requestData.service_name} is Ready for Pickup!`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>/* similar styling */</style>
        </head>
        <body>
          <div class="header">
            <h1>Barangay SalinKuwenta</h1>
          </div>
          <div class="content">
            <h2>Document Ready for Pickup</h2>
            <p>Dear <strong>${userData.full_name}</strong>,</p>
            <p>Your <strong>${requestData.service_name}</strong> is now ready for pickup at the Barangay Hall.</p>
            <div style="background: #d4edda; padding: 15px; border-radius: 5px; margin: 15px 0;">
              <p><strong>Request ID:</strong> ${requestId}</p>
              <p><strong>Service:</strong> ${requestData.service_name}</p>
              <p><strong>Status:</strong> <span style="color: #155724;">READY FOR PICKUP</span></p>
            </div>
            <p><strong>Pickup Instructions:</strong></p>
            <ul>
              <li>Bring a valid government-issued ID</li>
              <li>Come during office hours (8:00 AM - 5:00 PM)</li>
              <li>Present this email or your request ID</li>
            </ul>
          </div>
          <div class="footer">
            <p>Barangay SalinKuwenta Official Notification</p>
          </div>
        </body>
        </html>
      `,
      text: `Your ${requestData.service_name} is ready for pickup! Request ID: ${requestId}`
    }
    // Add more status templates as needed
  };

  return templates[requestData.status] || templates.processing;
}

function getSubmissionEmailConfig(requestData, userData, requestId) {
  return {
    subject: `Service Request Submitted - ${requestData.service_name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>/* similar styling */</style>
      </head>
      <body>
        <div class="header">
          <h1>Barangay SalinKuwenta</h1>
        </div>
        <div class="content">
          <h2>Request Submitted Successfully</h2>
          <p>Dear <strong>${userData.full_name}</strong>,</p>
          <p>Your request for <strong>${requestData.service_name}</strong> has been received.</p>
          <div style="background: #e7f3ff; padding: 15px; border-radius: 5px; margin: 15px 0;">
            <p><strong>Request ID:</strong> ${requestId}</p>
            <p><strong>Service:</strong> ${requestData.service_name}</p>
            <p><strong>Purpose:</strong> ${requestData.purpose}</p>
            <p><strong>Needed By:</strong> ${requestData.deadline.toDate().toLocaleDateString()}</p>
            <p><strong>Status:</strong> <span style="color: #856404;">PENDING</span></p>
          </div>
          <p>We will process your request and notify you of any updates.</p>
        </div>
        <div class="footer">
          <p>Barangay SalinKuwenta Official Notification</p>
        </div>
      </body>
      </html>
    `,
    text: `Your ${requestData.service_name} request has been submitted. Request ID: ${requestId}`
  };
}