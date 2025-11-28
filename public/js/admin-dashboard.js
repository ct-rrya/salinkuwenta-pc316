 // ==== Firebase Config ====
    const firebaseConfig = {
      apiKey: "AIzaSyCMj8cmb6LGpFm3mYmvwwnaceA8fZA8nhs",
      authDomain: "salinkuwenta-pc316.firebaseapp.com",
      projectId: "salinkuwenta-pc316",
      storageBucket: "salinkuwenta-pc316.firebasestorage.app",
      messagingSenderId: "355900257920",
      appId: "1:355900257920:web:902fb81c2a92a023c4d865"
    };
    firebase.initializeApp(firebaseConfig);
    const db = firebase.firestore();
    const storage = firebase.storage();

    // ==== Global Variables ====
    let currentAdminCode = 'SK2025'; // Default admin code
    let parsedResidentsData = []; // Store parsed data from file

    // ==== UI Elements ====
    const loginModal = document.getElementById('adminLoginModal');
    const dashboardContent = document.getElementById('dashboardContent');
    const codeInput = document.getElementById('adminCodeInput');
    const loginError = document.getElementById('loginError');

    // ==== Login Handler ====
    function handleLogin() {
      const enteredCode = codeInput.value.trim();

      if (enteredCode === currentAdminCode) {
        // Success - show dashboard
        loginModal.style.display = 'none';
        dashboardContent.style.display = 'block';
        initializeDashboard();
      } else {
        loginError.textContent = 'Incorrect admin code.';
        codeInput.select();
      }
    }

    // ==== Event Listeners ====
    document.getElementById('submitAdminLogin').onclick = handleLogin;
    document.getElementById('cancelAdminLogin').onclick = () => window.location.href = '../index.html';
    codeInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleLogin();
    });

    // ==== Logout ====
    document.getElementById('logoutBtn').onclick = () => {
      window.location.href = 'index.html';
    };

    // ==== Initialize Dashboard After Login ====
    function initializeDashboard() {
      // Tab System
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
          btn.classList.add('active');
          document.getElementById(btn.dataset.tab).classList.add('active');
          
          // Load complaints when announcements tab is selected
          if (btn.dataset.tab === 'announcements') {
            loadComplaints();
          } else if (btn.dataset.tab === 'officials') {
            initializeOfficialsTab(); // Add this line
          }
        };
      });

      // Modal Controls
      document.querySelectorAll('.close-btn').forEach(btn => {
        btn.onclick = () => document.getElementById(btn.dataset.modal).classList.remove('active');
      });
      window.onclick = e => {
        if (e.target.classList.contains('modal')) e.target.classList.remove('active');
      };

      // Image Modal Controls
      document.querySelector('.close-image-modal').onclick = () => {
        document.getElementById('imageModal').classList.remove('active');
      };

      // Button Events
      document.getElementById('addPurokBtn').onclick = () => {
        document.getElementById('addPurokModal').classList.add('active');
      };

      document.getElementById('addResidentBtn').onclick = () => {
        loadPurokOptionsForResidents();
        document.getElementById('addResidentModal').classList.add('active');
      };

      document.getElementById('bulkImportBtn').onclick = () => {
        resetBulkImportModal();
        document.getElementById('bulkImportModal').classList.add('active');
      };

      document.getElementById('newAnnouncementBtn').onclick = () => {
        document.getElementById('newAnnouncementModal').classList.add('active');
      };

      // Initialize tabs
      initializeServicesTab();
      initializeEducationTab();
      initializeResidentManagement();

      // Load all data
      loadStats();
      loadPuroks();
      loadResidents();
      loadOfficials();
      loadAnnouncements();
      
      // Add event listener for complaint status filter
      document.getElementById('complaintStatusFilter').addEventListener('change', function() {
        loadComplaints(this.value);
      });
      
      // Initialize bulk import functionality
      initializeBulkImport();
    }
   
   
    // ==== OFFICIALS MANAGEMENT FUNCTIONS ====

    // Load officials data
    async function loadOfficials() {
      const tbody = document.querySelector('#officialsTable tbody');
      tbody.innerHTML = '<tr><td colspan="7">Loading officials...</td></tr>';
      
      try {
        const snap = await db.collection('officials').where('is_active', '==', true).get();
        let rows = '';

        if (snap.empty) {
          rows = '<tr><td colspan="7">No officials found.</td></tr>';
        } else {
          for (const doc of snap.docs) {
            const official = doc.data();
            
            // Get resident details for full name
            let fullName = '-';
            if (official.citizen_id) {
              const residentDoc = await db.collection('residents_master').doc(official.citizen_id).get();
              if (residentDoc.exists) {
                fullName = residentDoc.data().full_name;
              }
            }

            const roleBadgeClass = official.role || 'councilor';
            const roleDisplay = getRoleDisplayName(official.role);

            rows += `<tr data-id="${doc.id}">
              <td>${fullName}</td>
              <td>${official.citizen_id}</td>
              <td><span class="badge ${roleBadgeClass}">${roleDisplay}</span></td>
              <td>${official.username}</td>
              <td>${official.email || 'No email'}</td>
              <td><span class="badge active">Active</span></td>
              <td>
                <button class="btn btn-sm btn-danger delete-official" data-id="${doc.id}" data-username="${official.username}">Delete</button>
              </td>
            </tr>`;
          }
        }

        tbody.innerHTML = rows;
      } catch (err) {
        console.error('Error loading officials:', err);
        tbody.innerHTML = '<tr><td colspan="7">Error loading officials.</td></tr>';
      }
    }

    // Get role display name
    function getRoleDisplayName(role) {
      const roleNames = {
        'captain': 'Captain',
        'councilor': 'Councilor',
        'treasurer': 'Treasurer',
        'secretary': 'Secretary',
        'admin': 'Admin'
      };
      return roleNames[role] || 'Councilor';
    }

    // Load resident options for official form
    async function loadResidentOptionsForOfficial() {
      const datalist = document.getElementById('residentOptions');
      datalist.innerHTML = '';
      
      try {
        const snap = await db.collection('residents_master').orderBy('full_name').get();
        snap.forEach(doc => {
          const resident = doc.data();
          const option = document.createElement('option');
          option.value = doc.id;
          option.textContent = `${resident.full_name} (${doc.id})`;
          datalist.appendChild(option);
        });
      } catch (err) {
        console.error('Error loading resident options:', err);
      }
    }

    // Check role limits
    async function checkRoleLimit(role) {
      try {
        const snap = await db.collection('officials')
          .where('role', '==', role)
          .where('is_active', '==', true)
          .get();
        
        const currentCount = snap.size;
        const limits = {
          'captain': 1,
          'councilor': 7,
          'treasurer': 1,
          'secretary': 1,
          'admin': 999 // No practical limit
        };
        
        const limit = limits[role] || 0;
        return { current: currentCount, limit: limit, available: currentCount < limit };
      } catch (err) {
        console.error('Error checking role limit:', err);
        return { current: 0, limit: 0, available: false };
      }
    }

    // Update role limit info
    async function updateRoleLimitInfo(role) {
      const infoDiv = document.getElementById('roleLimitInfo');
      const submitBtn = document.getElementById('officialSubmitBtn');
      
      if (!role) {
        infoDiv.style.display = 'none';
        submitBtn.disabled = false;
        return;
      }
      
      const limitInfo = await checkRoleLimit(role);
      const roleName = getRoleDisplayName(role);
      
      if (limitInfo.available) {
        infoDiv.innerHTML = `${roleName}: ${limitInfo.current}/${limitInfo.limit} positions filled`;
        infoDiv.className = 'role-limit';
        infoDiv.style.display = 'block';
        submitBtn.disabled = false;
      } else {
        infoDiv.innerHTML = `${roleName}: LIMIT REACHED (${limitInfo.current}/${limitInfo.limit})`;
        infoDiv.className = 'role-limit warning';
        infoDiv.style.display = 'block';
        submitBtn.disabled = true;
      }
    }

    // Auto-fill resident name when citizen ID is entered
    document.getElementById('newCitizenId').addEventListener('change', async function() {
      const citizenId = this.value.trim();
      const fullNameField = document.getElementById('newFullName');
      
      if (citizenId) {
        try {
          const residentDoc = await db.collection('residents_master').doc(citizenId).get();
          if (residentDoc.exists) {
            fullNameField.value = residentDoc.data().full_name;
          } else {
            fullNameField.value = 'Resident not found';
          }
        } catch (err) {
          console.error('Error fetching resident:', err);
          fullNameField.value = 'Error loading resident';
        }
      } else {
        fullNameField.value = '';
      }
    });

    // Update role limit when role selection changes
    document.getElementById('newRole').addEventListener('change', function() {
      updateRoleLimitInfo(this.value);
    });

    // Add New Official
    document.getElementById('addOfficialForm').onsubmit = async e => {
      e.preventDefault();
      
      const citizenId = document.getElementById('newCitizenId').value.trim();
      const username = document.getElementById('newUsername').value.trim();
      const email = document.getElementById('newEmail').value.trim();
      const password = document.getElementById('newPassword').value;
      const role = document.getElementById('newRole').value;

      // Validate required fields
      if (!citizenId || !username || !email || !password || !role) {
        alert('Please fill in all required fields.');
        return;
      }

      try {
        // Verify citizen exists in residents_master
        const residentDoc = await db.collection('residents_master').doc(citizenId).get();
        if (!residentDoc.exists) {
          alert('Error: Citizen ID not found in residents master list.');
          return;
        }

        // Check if citizen is already an official
        const existingOfficial = await db.collection('officials')
          .where('citizen_id', '==', citizenId)
          .where('is_active', '==', true)
          .get();
        
        if (!existingOfficial.empty) {
          alert('Error: This citizen is already registered as an official.');
          return;
        }

        // Check if username already exists
        const existingUsername = await db.collection('officials')
          .where('username', '==', username)
          .where('is_active', '==', true)
          .get();
        
        if (!existingUsername.empty) {
          alert('Error: Username already exists. Please choose a different username.');
          return;
        }

        // Check role limit
        const limitInfo = await checkRoleLimit(role);
        if (!limitInfo.available) {
          alert(`Cannot add ${getRoleDisplayName(role)} - position limit reached (${limitInfo.current}/${limitInfo.limit})`);
          return;
        }

        // Create Firebase Auth user
        const auth = firebase.auth();
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const firebaseUserId = userCredential.user.uid;

        // Create official document
        await db.collection('officials').add({
          citizen_id: citizenId,
          username: username,
          email: email,
          role: role,
          firebase_uid: firebaseUserId,
          created_at: new Date(),
          created_by_admin: 'system',
          is_active: true,
          // Add workflow-specific fields
          can_approve_requests: ['captain', 'treasurer', 'secretary', 'admin'].includes(role),
          can_vote_requests: role === 'councilor',
          can_view_finances: ['treasurer', 'captain', 'admin'].includes(role),
          can_manage_projects: ['secretary', 'admin'].includes(role)
        });

        alert(`${getRoleDisplayName(role)} created successfully!`);
        document.getElementById('addOfficialModal').classList.remove('active');
        e.target.reset();
        document.getElementById('roleLimitInfo').style.display = 'none';
        loadOfficials();
        loadStats();
      } catch (err) {
        alert('Error creating official: ' + err.message);
      }
    };

    // Delete Official with Password Confirmation
    document.getElementById('officialsTable').addEventListener('click', async (e) => {
      if (e.target.classList.contains('delete-official')) {
        const officialId = e.target.dataset.id;
        const username = e.target.dataset.username;
        await prepareDeleteOfficial(officialId, username);
      }
    });

    // Prepare delete official modal
    async function prepareDeleteOfficial(officialId, username) {
      try {
        const doc = await db.collection('officials').doc(officialId).get();
        if (doc.exists) {
          const official = doc.data();
          
          // Get resident name for display
          let fullName = '-';
          if (official.citizen_id) {
            const residentDoc = await db.collection('residents_master').doc(official.citizen_id).get();
            if (residentDoc.exists) {
              fullName = residentDoc.data().full_name;
            }
          }
          
          const roleDisplay = getRoleDisplayName(official.role);
          
          document.getElementById('deleteOfficialInfo').innerHTML = `
            <p>You are about to delete the following official:</p>
            <div style="background: var(--background); padding: 1rem; border-radius: 0.5rem; margin: 1rem 0;">
              <p><strong>Name:</strong> ${fullName}</p>
              <p><strong>Role:</strong> ${roleDisplay}</p>
              <p><strong>Username:</strong> ${official.username}</p>
              <p><strong>Email:</strong> ${official.email}</p>
            </div>
            <p style="color: var(--danger); font-weight: 600;">This action cannot be undone.</p>
          `;
          
          document.getElementById('confirmDeleteBtn').dataset.id = officialId;
          document.getElementById('confirmDeleteBtn').dataset.username = official.username;
          document.getElementById('deleteOfficialModal').classList.add('active');
          document.getElementById('confirmPassword').value = '';
          document.getElementById('deleteError').textContent = '';
        }
      } catch (err) {
        alert('Error loading official data: ' + err.message);
      }
    }

    // Confirm delete with password verification
    document.getElementById('confirmDeleteBtn').addEventListener('click', async function() {
      const officialId = this.dataset.id;
      const username = this.dataset.username;
      const password = document.getElementById('confirmPassword').value;
      
      if (!password) {
        document.getElementById('deleteError').textContent = 'Please enter the official\'s password.';
        return;
      }
      
      try {
        // Get official data to get email
        const officialDoc = await db.collection('officials').doc(officialId).get();
        if (!officialDoc.exists) {
          document.getElementById('deleteError').textContent = 'Official not found.';
          return;
        }
        
        const official = officialDoc.data();
        
        // Try to sign in with the provided password to verify
        const auth = firebase.auth();
        await auth.signInWithEmailAndPassword(official.email, password);
        
        // If successful, delete the official
        await deleteOfficialAccount(officialId, official);
        
      } catch (err) {
        console.error('Password verification failed:', err);
        document.getElementById('deleteError').textContent = 'Incorrect password. Please enter the official\'s correct password.';
      }
    });

    // Delete official account
    async function deleteOfficialAccount(officialId, official) {
      try {
        const auth = firebase.auth();
        
        // Delete from Firebase Auth
        if (official.firebase_uid) {
          // Note: This requires special permissions in Firebase rules
          // If you don't have permission to delete users directly,
          // you can disable them instead
          try {
            await auth.currentUser.delete();
          } catch (err) {
            console.warn('Could not delete auth user:', err);
            // Fallback: Sign out the user and mark as inactive
          }
        }
        
        // Mark as inactive in Firestore
        await db.collection('officials').doc(officialId).update({
          is_active: false,
          deactivated_at: new Date(),
          deactivated_by: 'admin'
        });
        
        alert('Official deleted successfully!');
        document.getElementById('deleteOfficialModal').classList.remove('active');
        loadOfficials();
        loadStats();
        
      } catch (err) {
        alert('Error deleting official: ' + err.message);
      }
    }

    // Initialize officials tab
    function initializeOfficialsTab() {
      document.getElementById('addOfficialBtn').onclick = () => {
        loadResidentOptionsForOfficial();
        document.getElementById('addOfficialModal').classList.add('active');
        document.getElementById('addOfficialForm').reset();
        document.getElementById('newPassword').value = '123456'; // Set default password
        document.getElementById('roleLimitInfo').style.display = 'none';
      };
      
      loadOfficials();
    }


    // ==== RESIDENT MANAGEMENT FUNCTIONS ====

let residentsData = [];
let filteredResidents = [];
let currentSort = { field: 'full_name', direction: 'asc' };
let currentPage = 1;
let rowsPerPage = 10;
let searchTimeout;
let currentEditingResident = null;

// Initialize resident management
function initializeResidentManagement() {
  // Event listeners for filters
  document.getElementById('searchResidents').addEventListener('input', handleSearch);
  document.getElementById('filterPurok').addEventListener('change', applyFilters);
  document.getElementById('filterStatus').addEventListener('change', applyFilters);
  document.getElementById('rowsPerPage').addEventListener('change', handleRowsPerPageChange);
  document.getElementById('clearFilters').addEventListener('click', clearFilters);
  document.getElementById('exportResidents').addEventListener('click', exportResidentsToCSV);
  
  // Pagination events
  document.getElementById('prevPage').addEventListener('click', goToPreviousPage);
  document.getElementById('nextPage').addEventListener('click', goToNextPage);
  
  // Sorting events
  document.querySelectorAll('#residentsTable th[data-sort]').forEach(th => {
    th.addEventListener('click', () => handleSort(th.dataset.sort));
  });
  
  // Bulk import events
  document.getElementById('bulkImportBtn').addEventListener('click', () => {
    resetBulkImportModal();
    document.getElementById('bulkImportModal').classList.add('active');
  });
  
  initializeBulkImport();
  
  // Edit resident form
  document.getElementById('editResidentForm').addEventListener('submit', handleEditResident);
  
  // Delete resident confirmation
  document.getElementById('confirmDeleteResidentBtn').addEventListener('click', confirmDeleteResident);
  
  // Load purok options for filters and forms
  loadPurokFilterOptions();
}

// ==== BULK IMPORT FUNCTIONS (WITH DATE FIX) ====

function initializeBulkImport() {
  const fileInput = document.getElementById('residentFile');
  const fileUploadArea = document.getElementById('fileUploadArea');
  const confirmImportBtn = document.getElementById('confirmImportBtn');
  
  fileInput.addEventListener('change', handleFileSelect);
  
  fileUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileUploadArea.classList.add('dragover');
  });
  
  fileUploadArea.addEventListener('dragleave', () => {
    fileUploadArea.classList.remove('dragover');
  });
  
  fileUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    fileUploadArea.classList.remove('dragover');
    
    if (e.dataTransfer.files.length) {
      fileInput.files = e.dataTransfer.files;
      handleFileSelect();
    }
  });
  
  fileUploadArea.addEventListener('click', () => {
    fileInput.click();
  });
  
  confirmImportBtn.addEventListener('click', importResidents);
  document.getElementById('downloadTemplateBtn').addEventListener('click', downloadCSVTemplate);
}

function resetBulkImportModal() {
  document.getElementById('filePreview').style.display = 'none';
  document.getElementById('residentFile').value = '';
  document.getElementById('importProgress').style.display = 'none';
  document.getElementById('importSummary').style.display = 'none';
  document.getElementById('confirmImportBtn').style.display = 'none';
  document.getElementById('errorDetails').innerHTML = '';
  parsedResidentsData = [];
}

function handleFileSelect() {
  const fileInput = document.getElementById('residentFile');
  const file = fileInput.files[0];
  
  if (!file) return;
  
  const fileExtension = file.name.split('.').pop().toLowerCase();
  
  if (!['csv', 'xlsx', 'xls'].includes(fileExtension)) {
    alert('Please select a CSV or Excel file.');
    return;
  }
  
  const reader = new FileReader();
  
  reader.onload = async function(e) {
    try {
      let data;
      
      if (fileExtension === 'csv') {
        // Use Papa Parse for CSV
        data = await parseCSV(e.target.result);
      } else {
        data = parseExcel(e.target.result);
      }
      
      if (data && data.length > 0) {
        parsedResidentsData = data;
        displayPreview(data);
        document.getElementById('filePreview').style.display = 'block';
        document.getElementById('confirmImportBtn').style.display = 'inline-block';
      } else {
        alert('No valid data found in the file.');
      }
    } catch (error) {
      console.error('Error parsing file:', error);
      alert('Error parsing file: ' + error.message);
    }
  };
  
  if (fileExtension === 'csv') {
    reader.readAsText(file);
  } else {
    reader.readAsArrayBuffer(file);
  }
}

function parseCSV(csvText) {
  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      complete: function(results) {
        if (results.errors.length > 0) {
          reject(new Error(`CSV parsing error: ${results.errors[0].message}`));
          return;
        }
        
        const data = results.data;
        
        // Validate required columns
        const requiredColumns = ['Full Name', 'Birth Date', 'Address', 'Purok ID'];
        const firstRow = data[0] || {};
        const missingColumns = requiredColumns.filter(col => !(col in firstRow));
        
        if (missingColumns.length > 0) {
          reject(new Error(`Missing required columns: ${missingColumns.join(', ')}`));
          return;
        }
        
        // Process data
        const processedData = data.filter(row => {
          if (!row['Full Name'] || !row['Birth Date'] || !row['Address'] || !row['Purok ID']) {
            return false;
          }
          
          // Fix date format
          row['Birth Date'] = parseDate(row['Birth Date']);
          
          return true;
        });
        
        resolve(processedData);
      },
      error: function(error) {
        reject(error);
      }
    });
  });
}

function parseExcel(arrayBuffer) {
  if (typeof XLSX === 'undefined') {
    throw new Error('Excel parsing library not loaded. Please try using CSV format instead.');
  }
  
  try {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);
    
    if (!jsonData || jsonData.length === 0) {
      throw new Error('No data found in the Excel file.');
    }
    
    const requiredColumns = ['Full Name', 'Birth Date', 'Address', 'Purok ID'];
    const firstRow = jsonData[0] || {};
    const missingColumns = requiredColumns.filter(col => !(col in firstRow));
    
    if (missingColumns.length > 0) {
      throw new Error(`Missing required columns: ${missingColumns.join(', ')}`);
    }
    
    return jsonData.filter(row => {
      if (!row['Full Name'] || !row['Birth Date'] || !row['Address'] || !row['Purok ID']) {
        return false;
      }
      
      // Fix Excel date serial numbers
      row['Birth Date'] = parseDate(row['Birth Date']);
      
      return true;
    });
  } catch (error) {
    throw new Error(`Excel parsing error: ${error.message}`);
  }
}

// FIX FOR EXCEL DATE ISSUE
function parseDate(dateValue) {
  if (!dateValue) return '';
  
  // If it's already a proper date string
  if (typeof dateValue === 'string' && dateValue.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return dateValue;
  }
  
  // If it's an Excel serial number (like 33008)
  if (typeof dateValue === 'number' && dateValue > 25567) { // Excel dates start from 1900-01-01
    // Convert Excel serial number to JavaScript Date
    const excelEpoch = new Date(1899, 11, 30); // Excel epoch is 1900-01-00 (yes, day 0)
    const jsDate = new Date(excelEpoch.getTime() + (dateValue - 1) * 24 * 60 * 60 * 1000);
    
    // Format as YYYY-MM-DD
    const year = jsDate.getFullYear();
    const month = String(jsDate.getMonth() + 1).padStart(2, '0');
    const day = String(jsDate.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
  }
  
  // If it's a JavaScript Date object
  if (dateValue instanceof Date) {
    const year = dateValue.getFullYear();
    const month = String(dateValue.getMonth() + 1).padStart(2, '0');
    const day = String(dateValue.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  // Try to parse as date string
  try {
    const parsedDate = new Date(dateValue);
    if (!isNaN(parsedDate.getTime())) {
      const year = parsedDate.getFullYear();
      const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
      const day = String(parsedDate.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  } catch (e) {
    console.warn('Could not parse date:', dateValue);
  }
  
  return dateValue; // Return as-is if we can't parse
}

function displayPreview(data) {
  const previewTableBody = document.getElementById('previewTableBody');
  previewTableBody.innerHTML = '';
  
  const previewData = data.slice(0, 10);
  
  previewData.forEach((row, index) => {
    const tr = document.createElement('tr');
    
    tr.innerHTML = `
      <td>${row['Full Name'] || ''}</td>
      <td>${row['Birth Date'] || ''}</td>
      <td>${row['Address'] || ''}</td>
      <td>${row['Precinct No.'] || ''}</td>
      <td>${row['Purok ID'] || ''}</td>
      <td><span class="badge active">Ready to import</span></td>
    `;
    
    previewTableBody.appendChild(tr);
  });
  
  if (data.length > 10) {
    const moreRow = document.createElement('tr');
    moreRow.innerHTML = `<td colspan="6" style="text-align: center; font-style: italic;">... and ${data.length - 10} more rows</td>`;
    previewTableBody.appendChild(moreRow);
  }
}

async function importResidents() {
  if (parsedResidentsData.length === 0) {
    alert('No data to import.');
    return;
  }
  
  const confirmImportBtn = document.getElementById('confirmImportBtn');
  const importProgress = document.getElementById('importProgress');
  const progressFill = document.getElementById('progressFill');
  const progressText = document.getElementById('progressText');
  const importSummary = document.getElementById('importSummary');
  const summaryTotal = document.getElementById('summaryTotal');
  const summarySuccess = document.getElementById('summarySuccess');
  const summaryError = document.getElementById('summaryError');
  const errorDetails = document.getElementById('errorDetails');
  
  confirmImportBtn.disabled = true;
  confirmImportBtn.textContent = 'Importing...';
  importProgress.style.display = 'block';
  importSummary.style.display = 'block';
  errorDetails.innerHTML = '';
  
  let successCount = 0;
  let errorCount = 0;
  const totalCount = parsedResidentsData.length;
  const errors = [];
  
  summaryTotal.textContent = totalCount;
  
  // Get all existing puroks for validation and mapping
  const puroksSnapshot = await db.collection('puroks').get();
  const purokMap = {}; // Map purok numbers to IDs
  const validPurokIds = new Set();
  
  // Create mapping for purok numbers to IDs (e.g., 1 -> PRK001, 2 -> PRK002, etc.)
  puroksSnapshot.docs.forEach(doc => {
    validPurokIds.add(doc.id);
    
    // Extract number from purok ID (PRK001 -> 1, PRK002 -> 2, etc.)
    const purokNumber = parseInt(doc.id.replace('PRK', ''));
    if (!isNaN(purokNumber)) {
      purokMap[purokNumber] = doc.id;
      purokMap[purokNumber.toString()] = doc.id; // Also map string versions
    }
    
    // Also map by name if possible
    const purokData = doc.data();
    if (purokData.name) {
      // Extract number from purok name (Purok 1 -> 1, Purok 2 -> 2, etc.)
      const nameMatch = purokData.name.match(/\d+/);
      if (nameMatch) {
        const nameNumber = parseInt(nameMatch[0]);
        purokMap[nameNumber] = doc.id;
        purokMap[nameNumber.toString()] = doc.id;
      }
    }
  });
  
  console.log('Purok Mapping:', purokMap); // Debug log
  
  for (let i = 0; i < parsedResidentsData.length; i++) {
    const residentData = parsedResidentsData[i];
    
    try {
      let purokId = residentData['Purok ID'];
      
      // Convert purok number to purok ID if needed
      if (purokId && !validPurokIds.has(purokId)) {
        // Try to convert number to purok ID
        const purokNumber = parseInt(purokId);
        if (!isNaN(purokNumber) && purokMap[purokNumber]) {
          purokId = purokMap[purokNumber];
          console.log(`Converted purok ${residentData['Purok ID']} to ${purokId}`);
        }
      }
      
      // Validate purok exists
      if (!purokId || !validPurokIds.has(purokId)) {
        throw new Error(`Purok ID "${residentData['Purok ID']}" not found. Available puroks: ${Array.from(validPurokIds).join(', ')}`);
      }
      
      // Validate date format
      if (!isValidDate(residentData['Birth Date'])) {
        throw new Error(`Invalid date format: "${residentData['Birth Date']}"`);
      }
      
      const citizenId = generateCitizenId();
      
      await db.collection('residents_master').doc(citizenId).set({
        citizen_id: citizenId,
        full_name: residentData['Full Name'],
        birth_date: residentData['Birth Date'],
        address: residentData['Address'],
        precinct_no: residentData['Precinct No.'] || '',
        purok_id: purokId, // Use the converted purok ID
        created_at: new Date(),
        created_by: 'admin_bulk_import'
      });
      
      successCount++;
    } catch (error) {
      errorCount++;
      errors.push(`Row ${i + 1}: ${residentData['Full Name']} - ${error.message}`);
    }
    
    const progress = Math.round(((i + 1) / totalCount) * 100);
    progressFill.style.width = `${progress}%`;
    progressText.textContent = `Processing ${progress}% (${i + 1}/${totalCount})`;
    
    summarySuccess.textContent = successCount;
    summaryError.textContent = errorCount;
  }
  
  // Show error details if any
  if (errors.length > 0) {
    errorDetails.innerHTML = `
      <h5 style="color: var(--danger); margin-bottom: 0.5rem;">Error Details:</h5>
      <div style="font-size: 0.875rem; color: var(--danger);">
        ${errors.map(error => `<div>• ${error}</div>`).join('')}
      </div>
    `;
  }
  
  progressText.textContent = `Import completed!`;
  confirmImportBtn.textContent = 'Import Completed';
  confirmImportBtn.disabled = true;
  
  setTimeout(() => {
    if (errorCount === 0) {
      alert(`Successfully imported all ${successCount} residents!`);
    } else {
      alert(`Import completed with ${successCount} successful and ${errorCount} failed imports.`);
    }
    
    loadResidents();
    loadStats();
    
    setTimeout(() => {
      document.getElementById('bulkImportModal').classList.remove('active');
    }, 2000);
  }, 1000);
}

function isValidDate(dateString) {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateString)) return false;
  
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date) && dateString === date.toISOString().split('T')[0];
}

function downloadCSVTemplate() {
  // Get the actual purok IDs from the system
  let purokExample = "PRK001";
  
  // Try to get the first purok ID for the template
  db.collection('puroks').limit(1).get().then(snapshot => {
    if (!snapshot.empty) {
      purokExample = snapshot.docs[0].id;
    }
    
    const csvContent = "Full Name,Birth Date,Address,Precinct No.,Purok ID\n" +
                      `Juan Dela Cruz,1990-05-15,Street 1, Bogo City,5,${purokExample}\n` +
                      `Maria Santos,1985-08-22,Street 2, Bogo City,,${purokExample}\n` +
                      "IMPORTANT: Purok ID must be the exact ID from the system (e.g., PRK001, PRK002)\n" +
                      "You can also use purok numbers (1, 2, 3) and the system will convert them automatically";
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', 'resident_import_template.csv');
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }).catch(err => {
    // Fallback template
    const csvContent = "Full Name,Birth Date,Address,Precinct No.,Purok ID\n" +
                      "Juan Dela Cruz,1990-05-15,Street 1, Bogo City,5,PRK001\n" +
                      "Maria Santos,1985-08-22,Street 2, Bogo City,,PRK002\n" +
                      "Pedro Gonzales,1978-12-03,Street 3, Bogo City,3,PRK003\n" +
                      "NOTE: Use actual Purok IDs from your system or numbers (1, 2, 3)";
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', 'resident_import_template.csv');
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}

// ==== EDIT RESIDENT FUNCTIONS ====

function handleEditResidentClick(citizenId) {
  const resident = residentsData.find(r => r.citizen_id === citizenId);
  
  if (!resident) {
    alert('Resident not found.');
    return;
  }
  
  currentEditingResident = resident;
  
  // Populate the edit form
  document.getElementById('editCitizenId').value = resident.citizen_id;
  document.getElementById('editFullName').value = resident.full_name;
  document.getElementById('editBirthDate').value = resident.birth_date || '';
  
  // Load purok options for edit form
  loadPurokOptionsForEdit(resident.purok_id);
  
  document.getElementById('editResidentModal').classList.add('active');
}

async function loadPurokOptionsForEdit(selectedPurokId = '') {
  const select = document.getElementById('editPurokId');
  select.innerHTML = '<option value="">Select Purok</option>';
  
  try {
    const snap = await db.collection('puroks').orderBy('name').get();
    snap.forEach(doc => {
      const option = document.createElement('option');
      option.value = doc.id;
      option.textContent = `${doc.id} - ${doc.data().name}`;
      option.selected = doc.id === selectedPurokId;
      select.appendChild(option);
    });
  } catch (err) {
    console.error('Error loading purok options:', err);
  }
}

async function handleEditResident(e) {
  e.preventDefault();
  
  const citizenId = document.getElementById('editCitizenId').value;
  const fullName = document.getElementById('editFullName').value.trim();
  const birthDate = document.getElementById('editBirthDate').value;
  const purokId = document.getElementById('editPurokId').value;
  
  if (!fullName || !birthDate || !purokId) {
    alert('Please fill in all required fields.');
    return;
  }
  
  try {
    await db.collection('residents_master').doc(citizenId).update({
      full_name: fullName,
      birth_date: birthDate,
      purok_id: purokId,
      updated_at: new Date()
    });
    
    alert('Resident updated successfully!');
    document.getElementById('editResidentModal').classList.remove('active');
    loadResidents();
  } catch (err) {
    alert('Error updating resident: ' + err.message);
  }
}

// ==== DELETE RESIDENT FUNCTIONS ====

function handleDeleteResidentClick(citizenId) {
  const resident = residentsData.find(r => r.citizen_id === citizenId);
  
  if (!resident) {
    alert('Resident not found.');
    return;
  }
  
  document.getElementById('deleteResidentInfo').innerHTML = `
    <div style="background: var(--background); padding: 1rem; border-radius: 0.5rem;">
      <p><strong>Name:</strong> ${resident.full_name}</p>
      <p><strong>Citizen ID:</strong> ${resident.citizen_id}</p>
      <p><strong>Purok:</strong> ${resident.purok_name}</p>
      <p><strong>Birth Date:</strong> ${resident.birth_date || 'Not specified'}</p>
    </div>
  `;
  
  document.getElementById('confirmDeleteResidentBtn').dataset.citizenId = citizenId;
  document.getElementById('deleteResidentModal').classList.add('active');
}

async function confirmDeleteResident() {
  const citizenId = document.getElementById('confirmDeleteResidentBtn').dataset.citizenId;
  
  if (!citizenId) {
    alert('No resident selected for deletion.');
    return;
  }
  
  try {
    // Check if resident has registered account
    const userDoc = await db.collection('users').where('citizen_id', '==', citizenId).get();
    if (!userDoc.empty) {
      alert('Cannot delete resident - user account exists. Delete the user account first.');
      return;
    }
    
    await db.collection('residents_master').doc(citizenId).delete();
    
    alert('Resident deleted successfully!');
    document.getElementById('deleteResidentModal').classList.remove('active');
    loadResidents();
    loadStats();
  } catch (err) {
    alert('Error deleting resident: ' + err.message);
  }
}

// ==== TABLE SORTING AND FILTERING FUNCTIONS ====

// Load purok options for filter dropdown
async function loadPurokFilterOptions() {
  const select = document.getElementById('filterPurok');
  
  try {
    const snap = await db.collection('puroks').orderBy('name').get();
    snap.forEach(doc => {
      const option = document.createElement('option');
      option.value = doc.id;
      option.textContent = `${doc.id} - ${doc.data().name}`;
      select.appendChild(option);
    });
  } catch (err) {
    console.error('Error loading purok options:', err);
  }
}
   
// Handle search with debounce
function handleSearch(e) {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    applyFilters();
  }, 300);
}

// Apply all filters and refresh table
function applyFilters() {
  const searchTerm = document.getElementById('searchResidents').value.toLowerCase();
  const purokFilter = document.getElementById('filterPurok').value;
  const statusFilter = document.getElementById('filterStatus').value;
  
  filteredResidents = residentsData.filter(resident => {
    // Search filter
    const matchesSearch = !searchTerm || 
      resident.full_name.toLowerCase().includes(searchTerm) ||
      resident.citizen_id.toLowerCase().includes(searchTerm) ||
      (resident.address && resident.address.toLowerCase().includes(searchTerm));
    
    // Purok filter
    const matchesPurok = !purokFilter || resident.purok_id === purokFilter;
    
    // Status filter
    const matchesStatus = !statusFilter || 
      (statusFilter === 'active' && resident.is_user) ||
      (statusFilter === 'inactive' && !resident.is_user);
    
    return matchesSearch && matchesPurok && matchesStatus;
  });
  
  // Apply sorting
  applySorting();
  
  // Reset to first page
  currentPage = 1;
  
  // Refresh table
  renderResidentsTable();
}

// Handle sorting
function handleSort(field) {
  if (currentSort.field === field) {
    // Toggle direction if same field
    currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
  } else {
    // New field, default to ascending
    currentSort.field = field;
    currentSort.direction = 'asc';
  }
  
  applySorting();
  renderResidentsTable();
  updateSortIndicators();
}

// Apply current sort to filtered data
function applySorting() {
  filteredResidents.sort((a, b) => {
    let aValue = a[currentSort.field];
    let bValue = b[currentSort.field];
    
    // Handle null/undefined values
    if (aValue == null) aValue = '';
    if (bValue == null) bValue = '';
    
    // Convert to string for comparison
    aValue = String(aValue).toLowerCase();
    bValue = String(bValue).toLowerCase();
    
    if (currentSort.direction === 'asc') {
      return aValue.localeCompare(bValue);
    } else {
      return bValue.localeCompare(aValue);
    }
  });
}

// Update sort indicators in table header
function updateSortIndicators() {
  document.querySelectorAll('#residentsTable th[data-sort]').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.sort === currentSort.field) {
      th.classList.add(`sort-${currentSort.direction}`);
    }
  });
}

// Clear all filters
function clearFilters() {
  document.getElementById('searchResidents').value = '';
  document.getElementById('filterPurok').value = '';
  document.getElementById('filterStatus').value = '';
  applyFilters();
}

// Handle rows per page change
function handleRowsPerPageChange(e) {
  rowsPerPage = parseInt(e.target.value);
  currentPage = 1;
  renderResidentsTable();
}

// Pagination functions
function goToPreviousPage() {
  if (currentPage > 1) {
    currentPage--;
    renderResidentsTable();
  }
}

function goToNextPage() {
  const totalPages = Math.ceil(filteredResidents.length / rowsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    renderResidentsTable();
  }
}

// Render residents table with pagination
function renderResidentsTable() {
  const tbody = document.querySelector('#residentsTable tbody');
  const paginationInfo = document.getElementById('paginationInfo');
  const prevBtn = document.getElementById('prevPage');
  const nextBtn = document.getElementById('nextPage');
  const pageNumbers = document.getElementById('pageNumbers');
  const showingStart = document.getElementById('showingStart');
  const showingEnd = document.getElementById('showingEnd');
  const totalRecords = document.getElementById('totalRecords');
  
  // Calculate pagination
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, filteredResidents.length);
  const currentResidents = filteredResidents.slice(startIndex, endIndex);
  const totalPages = Math.ceil(filteredResidents.length / rowsPerPage);
  
  // Update pagination info
  showingStart.textContent = filteredResidents.length > 0 ? startIndex + 1 : 0;
  showingEnd.textContent = endIndex;
  totalRecords.textContent = filteredResidents.length;
  
  // Update pagination buttons
  prevBtn.disabled = currentPage === 1;
  nextBtn.disabled = currentPage === totalPages || totalPages === 0;
  
  // Render page numbers
  pageNumbers.innerHTML = '';
  const maxPagesToShow = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
  let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
  
  if (endPage - startPage + 1 < maxPagesToShow) {
    startPage = Math.max(1, endPage - maxPagesToShow + 1);
  }
  
  for (let i = startPage; i <= endPage; i++) {
    const pageBtn = document.createElement('button');
    pageBtn.className = `btn btn-sm ${i === currentPage ? 'btn-primary' : ''}`;
    pageBtn.textContent = i;
    pageBtn.onclick = () => {
      currentPage = i;
      renderResidentsTable();
    };
    pageNumbers.appendChild(pageBtn);
  }
  
  // Render table rows
  if (currentResidents.length === 0) {
    tbody.innerHTML = `
      <tr class="no-results">
        <td colspan="6">
          ${filteredResidents.length === 0 && residentsData.length > 0 ? 
            'No residents match your filters.' : 
            'No residents found.'}
        </td>
      </tr>
    `;
    return;
  }
  
  let rows = '';
  currentResidents.forEach(resident => {
    const badgeClass = resident.is_user ? 'active' : 'inactive';
    const statusText = resident.is_user ? 'Active User' : 'Not Registered';
    
    rows += `<tr data-id="${resident.citizen_id}">
      <td>${resident.full_name}</td>
      <td>${resident.citizen_id}</td>
      <td>${resident.purok_name}</td>
      <td>${resident.birth_date || '-'}</td>
      <td><span class="badge ${badgeClass}">${statusText}</span></td>
      <td>
        <button class="btn btn-sm btn-primary edit-resident">Edit</button>
        <button class="btn btn-sm btn-danger delete-resident">Delete</button>
      </td>
    </tr>`;
  });
  
  tbody.innerHTML = rows;
}

    // Updated loadResidents function
async function loadResidents() {
  const tbody = document.querySelector('#residentsTable tbody');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="6">Loading residents...</td></tr>';
  
  try {
    const residentsSnap = await db.collection('residents_master').get();
    const usersSnap = await db.collection('users').get();

    const userMap = {};
    usersSnap.docs.forEach(d => userMap[d.data().citizen_id] = d.data());

    residentsData = [];
    
    for (const doc of residentsSnap.docs) {
      const resident = doc.data();
      
      let purokName = '-';
      if (resident.purok_id) {
        const purokDoc = await db.collection('puroks').doc(resident.purok_id).get();
        if (purokDoc.exists) {
          purokName = purokDoc.data().name;
        }
      }

      residentsData.push({
        citizen_id: resident.citizen_id,
        full_name: resident.full_name,
        birth_date: resident.birth_date,
        address: resident.address,
        precinct_no: resident.precinct_no,
        purok_id: resident.purok_id,
        purok_name: purokName,
        is_user: !!userMap[resident.citizen_id]
      });
    }

    filteredResidents = [...residentsData];
    applySorting();
    renderResidentsTable();
    
    // Add event delegation for edit/delete buttons
    if (!document.getElementById('residentsTable').hasListener) {
      document.getElementById('residentsTable').addEventListener('click', handleTableClick);
      document.getElementById('residentsTable').hasListener = true;
    }
    
  } catch (err) {
    console.error('Error loading residents:', err);
    tbody.innerHTML = '<tr class="no-results"><td colspan="6">Error loading residents.</td></tr>';
  }
}

function handleTableClick(e) {
  const row = e.target.closest('tr');
  if (!row) return;
  
  const citizenId = row.dataset.id;
  
  if (e.target.classList.contains('edit-resident')) {
    handleEditResidentClick(citizenId);
  } else if (e.target.classList.contains('delete-resident')) {
    handleDeleteResidentClick(citizenId);
  }
}

// Export residents to CSV
function exportResidentsToCSV() {
  const dataToExport = filteredResidents.length > 0 ? filteredResidents : residentsData;
  
  if (dataToExport.length === 0) {
    alert('No residents data to export.');
    return;
  }
  
  // CSV headers
  const headers = ['Full Name', 'Citizen ID', 'Purok', 'Birth Date', 'Address', 'Precinct No.', 'Status'];
  
  // CSV rows
  const csvRows = dataToExport.map(resident => [
    resident.full_name,
    resident.citizen_id,
    resident.purok_name,
    resident.birth_date || '',
    resident.address || '',
    resident.precinct_no || '',
    resident.is_user ? 'Active User' : 'Not Registered'
  ]);
  
  // Create CSV content
  const csvContent = [
    headers.join(','),
    ...csvRows.map(row => row.map(field => `"${field}"`).join(','))
  ].join('\n');
  
  // Create and download file
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `residents_export_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

    // Generate unique Citizen ID
    function generateCitizenId() {
      return 'CTZN' + Math.floor(10000 + Math.random() * 90000);
    }

    document.getElementById('addResidentForm').onsubmit = async e => {
      e.preventDefault();
      
      const fullName = document.getElementById('residentFullName').value.trim();
      const birthDate = document.getElementById('residentBirthDate').value;
      const address = document.getElementById('residentAddress').value.trim();
      const precinctNo = document.getElementById('residentPrecinct').value.trim();
      const purokId = document.getElementById('residentPurokId').value;

      if (!purokId) {
        alert('Please select a purok.');
        return;
      }

      try {
        const citizenId = generateCitizenId();
        
        await db.collection('residents_master').doc(citizenId).set({
          citizen_id: citizenId,
          full_name: fullName,
          birth_date: birthDate,
          address: address,
          precinct_no: precinctNo || '',
          purok_id: purokId,
          created_at: new Date(),
          created_by: 'admin'
        });

        alert(`Resident added successfully! Citizen ID: ${citizenId}`);
        document.getElementById('addResidentModal').classList.remove('active');
        e.target.reset();
        loadResidents();
        loadStats();
      } catch (err) {
        alert('Error adding resident: ' + err.message);
      }
    };

    // Load purok options for resident form
    async function loadPurokOptionsForResidents() {
      const select = document.getElementById('residentPurokId');
      select.innerHTML = '<option value="">Select Purok</option>';
      
      try {
        const snap = await db.collection('puroks').orderBy('name').get();
        snap.forEach(doc => {
          const option = document.createElement('option');
          option.value = doc.id;
          option.textContent = `${doc.id} - ${doc.data().name}`;
          select.appendChild(option);
        });
      } catch (err) {
        console.error('Error loading purok options:', err);
      }
    }


    // ==== PUROK MANAGEMENT ====
    async function loadPuroks() {
      const container = document.getElementById('puroksList');
      container.innerHTML = '<p>Loading puroks...</p>';
      
      try {
        const snap = await db.collection('puroks').orderBy('name').get();
        let html = '';

        if (snap.empty) {
          html = '<p>No puroks found. Add your first purok!</p>';
        } else {
          snap.forEach(doc => {
            const purok = doc.data();
            html += `
            <div class="purok-card">
              <div class="purok-id">${doc.id}</div>
              <div class="purok-name">${purok.name}</div>
              <div class="purok-stats">Residents: Loading...</div>
            </div>`;
          });
        }
        container.innerHTML = html;

        // Load resident counts for each purok
        loadPurokResidentCounts();
      } catch (err) {
        console.error('Error loading puroks:', err);
        container.innerHTML = '<p>Error loading puroks.</p>';
      }
    }

    async function loadPurokResidentCounts() {
      try {
        const residentsSnap = await db.collection('residents_master').get();
        const purokCounts = {};
        
        residentsSnap.forEach(doc => {
          const resident = doc.data();
          const purokId = resident.purok_id;
          if (purokId) {
            purokCounts[purokId] = (purokCounts[purokId] || 0) + 1;
          }
        });

        // Update purok cards with counts
        document.querySelectorAll('.purok-card').forEach(card => {
          const purokId = card.querySelector('.purok-id').textContent;
          const count = purokCounts[purokId] || 0;
          card.querySelector('.purok-stats').textContent = `Residents: ${count}`;
        });
      } catch (err) {
        console.error('Error loading purok counts:', err);
      }
    }

    async function loadPurokOptions() {
      const select = document.getElementById('newPurokId');
      select.innerHTML = '<option value="">Select Purok</option>';
      
      try {
        const snap = await db.collection('puroks').orderBy('name').get();
        snap.forEach(doc => {
          const option = document.createElement('option');
          option.value = doc.id;
          option.textContent = `${doc.id} - ${doc.data().name}`;
          select.appendChild(option);
        });
      } catch (err) {
        console.error('Error loading purok options:', err);
      }
    }

    // Add New Purok
    document.getElementById('addPurokForm').onsubmit = async e => {
      e.preventDefault();
      const purokName = document.getElementById('newPurokName').value.trim();

      if (!purokName) {
        alert('Please enter a purok name.');
        return;
      }

      try {
        // Get existing puroks to find next available ID
        const existingPuroks = await db.collection('puroks').get();
        const existingIds = new Set();
        
        existingPuroks.docs.forEach(doc => {
          existingIds.add(doc.id);
        });

        let nextNumber = 1;
        while (existingIds.has(`PRK${String(nextNumber).padStart(3, '0')}`)) {
          nextNumber++;
        }

        const purokId = `PRK${String(nextNumber).padStart(3, '0')}`;

        await db.collection('puroks').doc(purokId).set({
          name: purokName,
          created_at: new Date()
        });

        alert(`Purok created successfully: ${purokId} - ${purokName}`);
        document.getElementById('addPurokModal').classList.remove('active');
        e.target.reset();
        loadPuroks();
        loadStats();
      } catch (err) {
        alert('Error creating purok: ' + err.message);
      }
    };

    
    // ==== COMPLAINTS MANAGEMENT FUNCTIONS ====

// Enhanced Complaint Form Submission
document.getElementById('updateComplaintForm').onsubmit = async e => {
  e.preventDefault();
  
  const complaintId = document.getElementById('complaintId').value;
  const newStatus = document.getElementById('newStatus').value;
  const remarks = document.getElementById('complaintRemarks').value.trim();
  const proofImageFile = document.getElementById('proofImage').files[0];
  const updateBtn = document.getElementById('updateComplaintBtn');

  // Validate form
  if (!newStatus) {
    showComplaintMessage('Please select a new status.', 'error');
    return;
  }

  // Validate proof image for specific statuses
  if ((newStatus === 'implementation' || newStatus === 'completed') && !proofImageFile) {
    showComplaintMessage('Proof image is required for this status update.', 'error');
    return;
  }

  try {
    // Show loading state
    updateBtn.classList.add('loading');
    updateBtn.disabled = true;
    updateBtn.textContent = 'Updating Status...';

    let proofImageBase64 = null;
    
    // Convert proof image to base64 with compression if provided
    if (proofImageFile) {
      updateBtn.textContent = 'Compressing Image...';
      proofImageBase64 = await convertImageToBase64(proofImageFile);
    }

    // Get current complaint data
    const complaintDoc = await db.collection('complaints').doc(complaintId).get();
    const complaint = complaintDoc.data();
    
    // Prepare update data
    const updateData = {
      status: newStatus,
      updated_at: new Date(),
      updated_by: 'admin'
    };
    
    // Add remarks if provided
    if (remarks) {
      updateData.remarks = remarks;
    }
    
    // Add proof image to array if provided
    if (proofImageBase64) {
      const existingProofImages = complaint.proof_images || [];
      
      // Limit to 5 proof images maximum
      if (existingProofImages.length >= 5) {
        existingProofImages.shift(); // Remove oldest
      }
      
      existingProofImages.push(proofImageBase64);
      updateData.proof_images = existingProofImages;
    }
    
    // Update complaint in Firestore
    await db.collection('complaints').doc(complaintId).update(updateData);
    
    // Show success message
    showComplaintMessage(`Complaint status updated to ${getStatusDisplayName(newStatus)} successfully!`, 'success');
    
    // Close modal and reset form
    document.getElementById('updateComplaintModal').classList.remove('active');
    e.target.reset();
    document.getElementById('proofPreview').innerHTML = '';
    
    // Reload complaints with current filter
    const currentFilter = document.getElementById('complaintStatusFilter').value;
    await loadComplaints(currentFilter);

  } catch (err) {
    console.error('Error updating complaint:', err);
    
    if (err.message.includes('longer than 1048487 bytes')) {
      showComplaintMessage('Error: The proof image is too large. Please try with a smaller image file (under 500KB recommended).', 'error');
    } else {
      showComplaintMessage('Error updating complaint: ' + err.message, 'error');
    }
  } finally {
    // Reset button state
    updateBtn.classList.remove('loading');
    updateBtn.disabled = false;
    updateBtn.textContent = 'Update Status';
  }
};

// Enhanced loadComplaints function
async function loadComplaints(statusFilter = 'all') {
  const container = document.getElementById('complaintsList');
  container.innerHTML = '<div class="loading">Loading complaints...</div>';
  
  try {
    let query = db.collection('complaints').orderBy('submitted_at', 'desc');
    
    if (statusFilter !== 'all') {
      query = query.where('status', '==', statusFilter);
    }
    
    const snap = await query.get();
    let html = '';

    if (snap.empty) {
      html = `
        <div class="no-complaints">
          <div style="font-size: 3rem; margin-bottom: 1rem;">📝</div>
          <h3 style="color: var(--secondary); margin-bottom: 0.5rem;">No Complaints Found</h3>
          <p style="color: var(--secondary); margin: 0;">
            ${statusFilter === 'all' 
              ? 'No complaints have been submitted yet.' 
              : `No complaints with "${statusFilter}" status found.`}
          </p>
        </div>`;
    } else {
      for (const doc of snap.docs) {
        const complaint = doc.data();
        html += await createEnhancedComplaintCard(doc.id, complaint);
      }
    }
    container.innerHTML = html;
  } catch (err) {
    console.error('Error loading complaints:', err);
    container.innerHTML = `
      <div class="error-message">
        <div style="font-size: 2rem; margin-bottom: 1rem;">⚠️</div>
        <h3 style="color: var(--danger); margin-bottom: 0.5rem;">Error Loading Complaints</h3>
        <p style="margin: 0;">Please try refreshing the page or check your connection.</p>
      </div>`;
  }
}

// Enhanced complaint card creation
async function createEnhancedComplaintCard(complaintId, complaint) {
  // Get resident name
  let residentName = 'Unknown Resident';
  if (complaint.citizen_id) {
    try {
      const residentDoc = await db.collection('residents_master').doc(complaint.citizen_id).get();
      if (residentDoc.exists) {
        residentName = residentDoc.data().full_name;
      }
    } catch (err) {
      console.error('Error fetching resident name:', err);
    }
  }
  
  // Get purok name
  let purokName = 'Unknown Purok';
  if (complaint.purok_id) {
    try {
      const purokDoc = await db.collection('puroks').doc(complaint.purok_id).get();
      if (purokDoc.exists) {
        purokName = purokDoc.data().name;
      }
    } catch (err) {
      console.error('Error fetching purok name:', err);
    }
  }
  
  // Format description with enhanced styling
  const formattedDescription = formatComplaintDescription(complaint.description);
  
  // Create image gallery
  let imagesHtml = '';
  if (complaint.images && complaint.images.length > 0) {
    imagesHtml = '<div class="image-gallery">';
    complaint.images.slice(0, 3).forEach((img, index) => {
      imagesHtml += `
        <div class="image-container">
          <img src="${img}" alt="Complaint evidence ${index+1}" class="complaint-image" onclick="expandImage('${img}')">
        </div>`;
    });
    if (complaint.images.length > 3) {
      imagesHtml += `<div class="image-more">+${complaint.images.length - 3} more images</div>`;
    }
    imagesHtml += '</div>';
  }
  
  // Create proof images gallery
  let proofImagesHtml = '';
  if (complaint.proof_images && complaint.proof_images.length > 0) {
    proofImagesHtml = `
      <div class="proof-section">
        <div class="proof-label">Proof of Resolution</div>
        <div class="image-gallery">
          ${complaint.proof_images.slice(0, 2).map((img, index) => `
            <div class="image-container">
              <img src="${img}" alt="Resolution proof ${index+1}" class="complaint-image" onclick="expandImage('${img}')">
            </div>
          `).join('')}
          ${complaint.proof_images.length > 2 ? 
            `<div class="image-more">+${complaint.proof_images.length - 2} more proofs</div>` : ''}
        </div>
      </div>`;
  }
  
  // Create action buttons based on status
  let actionButtons = createComplaintActionButtons(complaintId, complaint.status);
  
  return `
    <div class="complaint-card" data-id="${complaintId}">
      <div class="complaint-header">
        <div class="complaint-title">${complaint.title || 'Untitled Complaint'}</div>
        <span class="complaint-status status-${complaint.status}">
          ${getStatusDisplayName(complaint.status)}
        </span>
      </div>
      
      <div class="complaint-meta">
        <span class="complaint-meta-item">
          <strong>Resident:</strong> ${residentName}
        </span>
        <span class="complaint-meta-item">
          <strong>Purok:</strong> ${purokName}
        </span>
        <span class="complaint-meta-item">
          <strong>Submitted:</strong> ${formatComplaintDate(complaint.submitted_at?.toDate())}
        </span>
        ${complaint.updated_at ? `
          <span class="complaint-meta-item">
            <strong>Last Updated:</strong> ${formatComplaintDate(complaint.updated_at?.toDate())}
          </span>
        ` : ''}
      </div>
      
      <div class="complaint-description">
        ${formattedDescription}
      </div>
      
      ${imagesHtml}
      ${proofImagesHtml}
      
      <div class="complaint-actions">
        ${actionButtons}
      </div>
    </div>
  `;
}

// Helper function to format complaint description
function formatComplaintDescription(description) {
  if (!description) {
    return '<p><em>No description provided.</em></p>';
  }
  
  const paragraphs = description.split('\n').filter(p => p.trim());
  
  if (paragraphs.length === 0) {
    return '<p><em>No description provided.</em></p>';
  }
  
  return paragraphs.map(paragraph => {
    const trimmed = paragraph.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      return `<p style="margin-left: 1.5rem;">${trimmed}</p>`;
    }
    return `<p>${trimmed}</p>`;
  }).join('');
}

// Helper function to create action buttons
function createComplaintActionButtons(complaintId, status) {
  switch (status) {
    case 'approved':
      return `
        <button class="btn btn-sm btn-info update-complaint" 
                data-id="${complaintId}" 
                data-status="implementation"
                title="Start implementation">
          🛠️ Start Repair
        </button>
      `;
    case 'implementation':
      return `
        <button class="btn btn-sm btn-success update-complaint" 
                data-id="${complaintId}" 
                data-status="completed"
                title="Mark as completed">
          ✅ Mark Complete
        </button>
      `;
    default:
      return `<span class="complaint-meta-item">No actions available</span>`;
  }
}

// Helper function to get status display name
function getStatusDisplayName(status) {
  const statusNames = {
    'pending': 'PENDING REVIEW',
    'approved': 'APPROVED',
    'implementation': 'IN PROGRESS',
    'completed': 'COMPLETED',
    'rejected': 'REJECTED'
  };
  return statusNames[status] || status.toUpperCase();
}

// Helper function to format complaint date
function formatComplaintDate(date) {
  if (!date) return 'Unknown date';
  
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(date);
}

// Enhanced message display for complaints
function showComplaintMessage(message, type = 'info') {
  // Remove any existing messages
  const existingMessage = document.querySelector('.complaint-message');
  if (existingMessage) {
    existingMessage.remove();
  }

  const messageDiv = document.createElement('div');
  messageDiv.className = `complaint-message complaint-${type}-message`;
  messageDiv.textContent = message;
  
  // Add to document
  document.body.appendChild(messageDiv);
  
  // Auto-remove after 5 seconds
  setTimeout(() => {
    if (messageDiv.parentNode) {
      messageDiv.remove();
    }
  }, 5000);
}

// Expand image in modal
    function expandImage(src) {
      document.getElementById('expandedImage').src = src;
      document.getElementById('imageModal').classList.add('active');
    }

// Enhanced proof image preview
document.getElementById('proofImage').addEventListener('change', function(e) {
  const file = this.files[0];
  const preview = document.getElementById('proofPreview');
  const uploadSection = document.getElementById('proofUploadSection');
  
  preview.innerHTML = '';
  
  if (file) {
    // Add active state to upload section
    uploadSection.classList.add('active');
    
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = function(e) {
        const img = document.createElement('img');
        img.src = e.target.result;
        img.alt = 'Proof image preview';
        preview.appendChild(img);
        
        // Show file size info
        const sizeInfo = document.createElement('div');
        sizeInfo.className = 'proof-size-info';
        sizeInfo.textContent = `File: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
        preview.appendChild(sizeInfo);
      };
      reader.readAsDataURL(file);
    }
  } else {
    uploadSection.classList.remove('active');
  }
});



    // Update complaint form submission
    document.getElementById('updateComplaintForm').onsubmit = async e => {
  e.preventDefault();
  
  const complaintId = document.getElementById('complaintId').value;
  const newStatus = document.getElementById('newStatus').value;
  const remarks = document.getElementById('complaintRemarks').value.trim();
  const proofImageFile = document.getElementById('proofImage').files[0];
  
  try {
    let proofImageBase64 = null;
    
    // Convert proof image to base64 with compression if provided
    if (proofImageFile) {
      // Show loading state
      const updateBtn = document.getElementById('updateComplaintBtn');
      updateBtn.disabled = true;
      updateBtn.textContent = 'Compressing Image...';
      
      try {
        proofImageBase64 = await convertImageToBase64(proofImageFile);
        
        // Reset button state
        updateBtn.disabled = false;
        updateBtn.textContent = 'Update Status';
      } catch (compressError) {
        // Reset button state on compression error
        updateBtn.disabled = false;
        updateBtn.textContent = 'Update Status';
        
        if (compressError.message.includes('too large')) {
          alert(compressError.message + '\n\nMaximum image size: 800KB\nRecommended: 500KB or less');
        } else {
          alert('Error compressing image: ' + compressError.message);
        }
        return;
      }
    }
    
    // Validate proof image requirement
    if ((newStatus === 'implementation' || newStatus === 'completed') && !proofImageBase64) {
      alert('Proof image is required for this status update.');
      return;
    }
    
    // Get current complaint data
    const complaintDoc = await db.collection('complaints').doc(complaintId).get();
    const complaint = complaintDoc.data();
    
    // Prepare update data
    const updateData = {
      status: newStatus,
      updated_at: new Date(),
      updated_by: 'admin'
    };
    
    // Add remarks if provided
    if (remarks) {
      updateData.remarks = remarks;
    }
    
    // Add proof image to array if provided
    if (proofImageBase64) {
      const existingProofImages = complaint.proof_images || [];
      
      // Limit to 5 proof images maximum to prevent document size issues
      if (existingProofImages.length >= 5) {
        // Remove the oldest proof image
        existingProofImages.shift();
      }
      
      existingProofImages.push(proofImageBase64);
      updateData.proof_images = existingProofImages;
    }
    
    // Update complaint in Firestore
    await db.collection('complaints').doc(complaintId).update(updateData);
    
    alert(`Complaint status updated to ${newStatus.toUpperCase()} successfully!`);
    document.getElementById('updateComplaintModal').classList.remove('active');
    loadComplaints(document.getElementById('complaintStatusFilter').value);
    
  } catch (err) {
    console.error('Error updating complaint:', err);
    
    if (err.message.includes('longer than 1048487 bytes')) {
      alert('Error: The proof image is too large even after compression. Please try with a smaller image file (under 500KB recommended).');
    } else {
      alert('Error updating complaint: ' + err.message);
    }
  }
};

    // Image compression function
    function compressImage(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = function() {
      // Calculate new dimensions while maintaining aspect ratio
      let width = img.width;
      let height = img.height;
      
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      
      canvas.width = width;
      canvas.height = height;
      
      // Draw image with compression
      ctx.drawImage(img, 0, 0, width, height);
      
      // Convert to base64 with compression
      const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
      resolve(compressedBase64);
    };
    
    img.onerror = function() {
      reject(new Error('Failed to load image'));
    };
    
    // Create object URL for the image
    img.src = URL.createObjectURL(file);
  });
}

    // Convert image file to base64
    function convertImageToBase64(file) {
  return new Promise((resolve, reject) => {
    // Check file size first
    const maxSize = 800 * 1024; // 800KB limit
    
    if (file.size <= maxSize) {
      // File is small enough, use direct conversion
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
      reader.readAsDataURL(file);
    } else {
      // File is too large, compress it
      compressImage(file)
        .then(compressedBase64 => {
          // Check if compressed size is acceptable
          const base64Size = (compressedBase64.length * 3) / 4; // Approximate byte size
          if (base64Size > 900 * 1024) { // 900KB safety margin
            reject(new Error('Image is too large even after compression. Please use a smaller image.'));
          } else {
            resolve(compressedBase64);
          }
        })
        .catch(reject);
    }
  });
}

    // Update complaint stats
    function updateComplaintStats(count) {
      const statElement = document.getElementById('totalComplaints');
      if (statElement) {
        statElement.textContent = count;
      }
    }



    // Enhanced Announcement Form with Styled Functionality
document.getElementById('announcementForm').onsubmit = async e => {
  e.preventDefault();
  
  const title = document.getElementById('annTitle').value.trim();
  const content = document.getElementById('annContent').value.trim();
  const file = document.getElementById('annFile').files[0];
  const submitBtn = e.target.querySelector('.btn-primary');

  // Validate form
  if (!title || !content) {
    showMessage('Please fill in all required fields.', 'error');
    return;
  }

  try {
    // Show loading state
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting Announcement...';

    let fileUrl = null;
    let fileName = null;
    let fileType = null;

    if (file) {
      const ref = storage.ref('announcements/' + Date.now() + '_' + file.name);
      await ref.put(file);
      fileUrl = await ref.getDownloadURL();
      fileName = file.name;
      fileType = file.type.startsWith('image/') ? 'image' : 'pdf';
    }

    // Create main announcement
    const announcementRef = await db.collection('announcements').add({
      title: title,
      content: content,
      posted_by: 'admin',
      posted_at: new Date()
    });

    // Add attachment if exists
    if (fileUrl) {
      await db.collection('announcements').doc(announcementRef.id)
        .collection('attachments').add({
          file_path: fileUrl,
          file_type: fileType,
          uploaded_at: new Date()
        });
    }

    // Show success message
    showMessage('Announcement posted successfully!', 'success');
    
    // Close modal and reset form
    document.getElementById('newAnnouncementModal').classList.remove('active');
    e.target.reset();
    document.getElementById('filePreview').innerHTML = '';
    
    // Reload announcements
    await loadAnnouncements();

  } catch (err) {
    console.error('Error posting announcement:', err);
    showMessage('Error posting announcement: ' + err.message, 'error');
  } finally {
    // Reset button state
    submitBtn.classList.remove('loading');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Post Announcement';
  }
};

// Enhanced loadAnnouncements function
async function loadAnnouncements() {
  const container = document.getElementById('announcementsList');
  container.innerHTML = '<div class="loading">Loading announcements...</div>';
  
  try {
    const snap = await db.collection('announcements').orderBy('posted_at', 'desc').get();
    let html = '';

    if (snap.empty) {
      html = '<div class="no-announcements">No announcements found. Create your first announcement to get started!</div>';
    } else {
      for (const doc of snap.docs) {
        const announcement = doc.data();
        
        // Get attachments
        const attachmentsSnap = await db.collection('announcements').doc(doc.id)
          .collection('attachments').get();
        
        let attachmentsHtml = '';
        attachmentsSnap.forEach(attDoc => {
          const att = attDoc.data();
          if (att.file_type === 'image') {
            attachmentsHtml += `
              <div class="attachment">
                <img src="${att.file_path}" alt="Announcement Attachment" onclick="expandImage('${att.file_path}')">
              </div>`;
          } else {
            attachmentsHtml += `
              <div class="attachment">
                <a href="${att.file_path}" target="_blank" rel="noopener">
                  📄 ${att.file_path.split('/').pop()}
                </a>
              </div>`;
          }
        });

        html += `
        <div class="announcement-card">
          <div class="card-header">
            <div class="card-title">${announcement.title || 'Untitled Announcement'}</div>
            <div class="card-meta">${formatAnnouncementDate(announcement.posted_at?.toDate())}</div>
          </div>
          <div class="card-content">${formatAnnouncementContent(announcement.content)}</div>
          ${attachmentsHtml ? attachmentsHtml : ''}
        </div>`;
      }
    }
    container.innerHTML = html;
  } catch (err) {
    console.error('Error loading announcements:', err);
    container.innerHTML = '<div class="error-message">Error loading announcements. Please try refreshing the page.</div>';
  }
}

// Helper function to format announcement content
function formatAnnouncementContent(content) {
  if (!content) return '<p>No content available.</p>';
  
  // Split by line breaks and create paragraphs
  const paragraphs = content.split('\n').filter(p => p.trim());
  
  if (paragraphs.length === 0) return '<p>No content available.</p>';
  
  return paragraphs.map(paragraph => `<p>${paragraph.trim()}</p>`).join('');
}

// Helper function to format announcement date
function formatAnnouncementDate(date) {
  if (!date) return 'Unknown date';
  
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(date);
}

// Enhanced message display function
function showMessage(message, type = 'info') {
  // Remove any existing messages
  const existingMessage = document.querySelector('.announcement-message');
  if (existingMessage) {
    existingMessage.remove();
  }

  const messageDiv = document.createElement('div');
  messageDiv.className = `announcement-message announcement-${type}-message`;
  messageDiv.textContent = message;
  
  // Add to document
  document.body.appendChild(messageDiv);
  
  // Auto-remove after 5 seconds
  setTimeout(() => {
    if (messageDiv.parentNode) {
      messageDiv.remove();
    }
  }, 5000);
}

// File preview enhancement
document.getElementById('annFile').addEventListener('change', function(e) {
  const file = this.files[0];
  const preview = document.getElementById('filePreview');
  
  preview.innerHTML = '';
  
  if (file) {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = function(e) {
        const img = document.createElement('img');
        img.src = e.target.result;
        img.alt = 'Selected file preview';
        preview.appendChild(img);
      };
      reader.readAsDataURL(file);
    } else if (file.type === 'application/pdf') {
      const pdfDiv = document.createElement('div');
      pdfDiv.className = 'pdf-preview';
      pdfDiv.innerHTML = `📄 <strong>${file.name}</strong> (${(file.size / 1024).toFixed(1)} KB)`;
      preview.appendChild(pdfDiv);
    } else {
      const fileDiv = document.createElement('div');
      fileDiv.className = 'file-preview';
      fileDiv.textContent = `Selected file: ${file.name}`;
      preview.appendChild(fileDiv);
    }
  }
});

    // ==== LOAD STATISTICS ====
    async function loadStats() {
      try {
        // Total residents
        const residentsSnap = await db.collection('residents_master').get();
        document.getElementById('totalResidents').textContent = residentsSnap.size;

        // Total officials
        const officialsSnap = await db.collection('officials').where('is_active', '==', true).get();
        document.getElementById('totalOfficials').textContent = officialsSnap.size;

        // Total puroks
        const puroksSnap = await db.collection('puroks').get();
        document.getElementById('totalPuroks').textContent = puroksSnap.size;

        // Total complaints
        const complaintsSnap = await db.collection('complaints').get();
        document.getElementById('totalComplaints').textContent = complaintsSnap.size;
      } catch (err) {
        console.error('Error loading stats:', err);
      }
    }

    // ==== SERVICES MANAGEMENT ====
function initializeServicesTab() {
    document.getElementById('addServiceBtn').onclick = () => {
        resetServiceForm();
        document.getElementById('serviceModalTitle').textContent = 'Add New Service';
        document.getElementById('serviceSubmitBtn').textContent = 'Add Service';
        document.getElementById('addServiceModal').classList.add('active');
    };
    
    loadServices();
}

// Enhanced Services Management Functions
async function loadServices() {
    const container = document.getElementById('servicesList');
    container.innerHTML = '<div class="loading">Loading services...</div>';
    
    try {
        const snap = await db.collection('services_offered').orderBy('name').get();
        let html = '';

        if (snap.empty) {
            html = `
                <div class="no-services">
                    <div style="font-size: 4rem; margin-bottom: 1.5rem;">🏢</div>
                    <h3 style="color: var(--secondary); margin-bottom: 1rem; font-size: 1.5rem;">No Services Available</h3>
                    <p style="color: var(--secondary); margin-bottom: 2rem; font-size: 1.1rem;">
                        Get started by adding your first service to help residents access essential barangay services.
                    </p>
                    <button class="btn btn-primary" onclick="document.getElementById('addServiceBtn').click()">
                        + Add Your First Service
                    </button>
                </div>
            `;
        } else {
            snap.forEach(doc => {
                const service = doc.data();
                html += createEnhancedServiceCard(doc.id, service);
            });
        }
        container.innerHTML = html;
        
        // Add event listeners for edit and delete buttons
        initializeServiceActions();
        
    } catch (err) {
        console.error('Error loading services:', err);
        container.innerHTML = `
            <div class="error-message">
                <div style="font-size: 2rem; margin-bottom: 1rem;">⚠️</div>
                <h3 style="color: var(--danger); margin-bottom: 0.5rem;">Error Loading Services</h3>
                <p style="margin: 0; line-height: 1.5;">
                    Unable to load services at this time. Please check your connection and try again.
                    <br><small>Error: ${err.message}</small>
                </p>
            </div>
        `;
    }
}

// Enhanced Service Card Creation
function createEnhancedServiceCard(serviceId, service) {
    const formattedFee = service.fee ? `₱${parseFloat(service.fee).toFixed(2)}` : 'Free';
    const processingTime = service.processing_time || 'Not specified';
    const statusClass = service.isActive !== false ? 'status-active' : 'status-inactive';
    const statusText = service.isActive !== false ? 'ACTIVE' : 'INACTIVE';
    
    return `
        <div class="service-card" data-id="${serviceId}">
            <div class="service-header">
                <div class="service-title">${service.name || 'Unnamed Service'}</div>
                <span class="service-status ${statusClass}">
                    ${statusText}
                </span>
            </div>
            
            <div class="service-meta">
                <span class="service-meta-item">
                    <strong>Service Fee:</strong> ${formattedFee}
                </span>
                <span class="service-meta-item">
                    <strong>Processing Time:</strong> ${processingTime}
                </span>
            </div>
            
            <div class="service-description">
                ${formatServiceDescription(service.description)}
            </div>
            
            <div class="required-notice">
                <strong>📝 Purok Recommendation Letter Required</strong>
                <small>A formal letter from a local community leader that vouches for the character, qualifications, and work ethic of a resident from a specific purok (neighborhood or subdivision). This document serves as official endorsement for service applications.</small>
            </div>
            
            <div class="service-actions">
                <button class="btn btn-primary edit-service" data-id="${serviceId}" title="Edit service details">
                    Edit Service
                </button>
                <button class="btn btn-danger delete-service" data-id="${serviceId}" title="Delete this service">
                    Delete Service
                </button>
            </div>
        </div>
    `;
}

// Reset service form
function resetServiceForm() {
    document.getElementById('serviceForm').reset();
    document.getElementById('editingServiceId').value = '';
    document.getElementById('serviceIsActive').checked = true;
}

// Enhanced service form submission
document.getElementById('serviceForm').onsubmit = async e => {
    e.preventDefault();
    
    const serviceId = document.getElementById('editingServiceId').value;
    const name = document.getElementById('serviceName').value.trim();
    const description = document.getElementById('serviceDescription').value.trim();
    const fee = document.getElementById('serviceFee').value;
    const processingTime = document.getElementById('serviceProcessingTime').value.trim();
    const isActive = document.getElementById('serviceIsActive').checked;
    const submitBtn = document.getElementById('serviceSubmitBtn');

    // Validate form
    if (!name) {
        showServiceMessage('Please enter a service name.', 'error');
        return;
    }

    try {
        // Show loading state
        submitBtn.classList.add('loading');
        submitBtn.disabled = true;
        submitBtn.textContent = serviceId ? 'Updating Service...' : 'Adding Service...';

        const serviceData = {
            name: name,
            description: description,
            fee: fee ? parseFloat(fee) : 0,
            processing_time: processingTime,
            isActive: isActive,
            updated_at: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        if (serviceId) {
            // Update existing service
            await db.collection('services_offered').doc(serviceId).update(serviceData);
            showServiceMessage('Service updated successfully!', 'success');
        } else {
            // Add new service
            serviceData.created_at = firebase.firestore.FieldValue.serverTimestamp();
            await db.collection('services_offered').add(serviceData);
            showServiceMessage('Service added successfully!', 'success');
        }
        
        // Close modal and reset form
        document.getElementById('addServiceModal').classList.remove('active');
        e.target.reset();
        
        // Reload services
        await loadServices();

    } catch (err) {
        console.error('Error saving service:', err);
        showServiceMessage('Error saving service: ' + err.message, 'error');
    } finally {
        // Reset button state
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        submitBtn.textContent = serviceId ? 'Update Service' : 'Add Service';
    }
};

// Helper function to format service description
function formatServiceDescription(description) {
    if (!description) {
        return '<p><em>No description provided for this service. Consider adding details about what residents can expect when applying.</em></p>';
    }
    
    const paragraphs = description.split('\n').filter(p => p.trim());
    
    if (paragraphs.length === 0) {
        return '<p><em>No description provided.</em></p>';
    }
    
    return paragraphs.map(paragraph => {
        const trimmed = paragraph.trim();
        // Add proper paragraph formatting
        return `<p>${trimmed}</p>`;
    }).join('');
}

// Initialize service action buttons
function initializeServiceActions() {
    // Edit service buttons
    document.querySelectorAll('.edit-service').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const serviceId = e.target.dataset.id;
            await loadServiceForEditing(serviceId);
        });
    });
}   

// Enhanced service editing
async function loadServiceForEditing(serviceId) {
    try {
        const doc = await db.collection('services_offered').doc(serviceId).get();
        if (doc.exists) {
            const service = doc.data();
            
            document.getElementById('editingServiceId').value = serviceId;
            document.getElementById('serviceName').value = service.name || '';
            document.getElementById('serviceDescription').value = service.description || '';
            document.getElementById('serviceFee').value = service.fee || '';
            document.getElementById('serviceProcessingTime').value = service.processing_time || '';
            document.getElementById('serviceIsActive').checked = service.isActive !== false;
            
            document.getElementById('serviceModalTitle').textContent = 'Edit Service';
            document.getElementById('serviceSubmitBtn').textContent = 'Update Service';
            document.getElementById('addServiceModal').classList.add('active');
            
            showServiceMessage('Service loaded for editing.', 'info');
        }
    } catch (err) {
        console.error('Error loading service:', err);
        showServiceMessage('Error loading service: ' + err.message, 'error');
    }
}

// Enhanced service deletion
async function deleteService(serviceId) {
    // Get service name for confirmation
    let serviceName = 'this service';
    try {
        const doc = await db.collection('services_offered').doc(serviceId).get();
        if (doc.exists) {
            serviceName = doc.data().name || 'this service';
        }
    } catch (err) {
        console.error('Error getting service name:', err);
    }
    
    if (confirm(`Are you sure you want to delete "${serviceName}"? This action cannot be undone and will remove the service from the system.`)) {
        try {
            await db.collection('services_offered').doc(serviceId).delete();
            showServiceMessage(`"${serviceName}" has been deleted successfully.`, 'success');
            await loadServices();
        } catch (err) {
            console.error('Error deleting service:', err);
            showServiceMessage('Error deleting service: ' + err.message, 'error');
        }
    }
}

// Service message display
function showServiceMessage(message, type = 'info') {
    // Remove any existing messages
    const existingMessage = document.querySelector('.service-message');
    if (existingMessage) {
        existingMessage.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `service-message service-${type}-message`;
    messageDiv.textContent = message;
    
    // Add to document
    document.body.appendChild(messageDiv);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.remove();
        }
    }, 5000);
}

// Edit Service
document.getElementById('servicesList').addEventListener('click', async (e) => {
    if (e.target.classList.contains('edit-service')) {
        const serviceId = e.target.dataset.id;
        await loadServiceForEditing(serviceId);
    }
    
    if (e.target.classList.contains('delete-service')) {
        const serviceId = e.target.dataset.id;
        await deleteService(serviceId);
    }
});



    // ==== EDUCATION INSTITUTIONS MANAGEMENT ====
    function initializeEducationTab() {
      document.getElementById('addInstitutionBtn').onclick = () => {
        resetInstitutionForm();
        document.getElementById('institutionModalTitle').textContent = 'Add New Education Institution';
        document.getElementById('institutionSubmitBtn').textContent = 'Add Institution';
        document.getElementById('addInstitutionModal').classList.add('active');
      };
      
      loadInstitutions();
    }

    // Enhanced Education Institutions Management Functions
async function loadInstitutions() {
    const container = document.getElementById('institutionsList');
    container.innerHTML = '<div class="loading">Loading education institutions...</div>';
    
    try {
        const snap = await db.collection('education_institutions').orderBy('name').get();
        let html = '';

        if (snap.empty) {
            html = `
                <div class="no-institutions">
                    <div style="font-size: 5rem; margin-bottom: 2rem;">🎓</div>
                    <h3 style="color: var(--secondary); margin-bottom: 1rem; font-size: 1.6rem;">No Education Institutions Registered</h3>
                    <p style="color: var(--secondary); margin-bottom: 2rem; font-size: 1.1rem; line-height: 1.6;">
                        Start building your education database by adding schools and institutions<br>
                        that serve your community residents.
                    </p>
                    <button class="btn btn-primary" onclick="document.getElementById('addInstitutionBtn').click()" style="padding: 1rem 2rem; font-size: 1.1rem;">
                        🏫 Add First Institution
                    </button>
                </div>
            `;
        } else {
            for (const doc of snap.docs) {
                const institution = doc.data();
                html += createEnhancedInstitutionCard(doc.id, institution);
            }
        }
        container.innerHTML = html;
        
        // Add event listeners for edit and delete buttons
        initializeInstitutionActions();
        
    } catch (err) {
        console.error('Error loading institutions:', err);
        container.innerHTML = `
            <div class="error-message">
                <div style="font-size: 2.5rem; margin-bottom: 1rem;">⚠️</div>
                <h3 style="color: var(--danger); margin-bottom: 0.75rem; font-size: 1.3rem;">Error Loading Institutions</h3>
                <p style="margin: 0; line-height: 1.6; font-size: 1.05rem;">
                    We encountered an issue while loading education institutions.<br>
                    Please check your connection and try again.
                    <br><br><small style="opacity: 0.8;">Technical details: ${err.message}</small>
                </p>
            </div>
        `;
    }
}

// Enhanced Institution Card Creation
function createEnhancedInstitutionCard(institutionId, institution) {
    const levels = institution.level || [];
    const statusClass = institution.is_active !== false ? 'status-active' : 'status-inactive';
    const statusText = institution.is_active !== false ? 'ACTIVE' : 'INACTIVE';
    
    // Format contact information
    const contactInfo = institution.contact ? formatContactInfo(institution.contact) : 'Not provided';
    const emailInfo = institution.email ? formatEmailInfo(institution.email) : 'Not provided';
    
    // Create levels badges
    const levelsHtml = levels.map(level => 
        `<span class="level-badge">${level}</span>`
    ).join('');
    
    return `
        <div class="institution-card" data-id="${institutionId}">
            <div class="institution-header">
                <div>
                    <div class="institution-name">${institution.name || 'Unnamed Institution'}</div>
                    <span class="institution-type">${institution.type || 'Not specified'}</span>
                </div>
                <span class="institution-status ${statusClass}">
                    ${statusText}
                </span>
            </div>
            
            <div class="institution-details">
                <div class="institution-detail">
                    <span class="institution-detail-label">Address</span>
                    <span>${institution.address || 'Address not provided'}</span>
                </div>
                
                <div class="institution-detail">
                    <span class="institution-detail-label">Principal/Head</span>
                    <span>${institution.principal || 'Not specified'}</span>
                </div>
                
                ${institution.contact ? `
                    <div class="institution-detail">
                        <span class="institution-detail-label">Contact Number</span>
                        <span>${contactInfo}</span>
                    </div>
                ` : ''}
                
                ${institution.email ? `
                    <div class="institution-detail">
                        <span class="institution-detail-label">Email Address</span>
                        <span>${emailInfo}</span>
                    </div>
                ` : ''}
                
                ${levels.length > 0 ? `
                    <div class="institution-detail">
                        <span class="institution-detail-label">Education Levels</span>
                        <div class="institution-levels">
                            ${levelsHtml}
                        </div>
                    </div>
                ` : ''}
            </div>
            
            <div class="institution-actions">
                <button class="btn btn-primary edit-institution" data-id="${institutionId}" title="Edit institution details">
                    Edit Institution
                </button>
                <button class="btn btn-danger delete-institution" data-id="${institutionId}" title="Delete this institution">
                    Delete Institution
                </button>
            </div>
        </div>
    `;
}

// Helper function to format contact information
function formatContactInfo(contact) {
    if (!contact) return 'Not provided';
    contact = String(contact); // convert to string
    const cleaned = contact.replace(/\D/g, '');
    if (cleaned.length === 11 && cleaned.startsWith('09')) {
        return cleaned.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3');
    }
    if (cleaned.length === 10 && cleaned.startsWith('9')) {
        return cleaned.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
    }
    return contact;
}

// Helper function to format email information
function formatEmailInfo(email) {
    return `<a href="mailto:${email}" style="color: var(--primary); text-decoration: none; font-weight: 600;">${email}</a>`;
}

// Initialize institution action buttons
function initializeInstitutionActions() {
    // Edit institution buttons
    document.querySelectorAll('.edit-institution').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const institutionId = e.target.dataset.id;
            await loadInstitutionForEditing(institutionId);
        });
    });
}

// Enhanced institution editing
async function loadInstitutionForEditing(institutionId) {
    try {
        const doc = await db.collection('education_institutions').doc(institutionId).get();
        if (doc.exists) {
            const institution = doc.data();
            
            document.getElementById('editingInstitutionId').value = institutionId;
            document.getElementById('institutionName').value = institution.name || '';
            document.getElementById('institutionType').value = institution.type || '';
            document.getElementById('institutionAddress').value = institution.address || '';
            document.getElementById('institutionPrincipal').value = institution.principal || '';
            document.getElementById('institutionContact').value = institution.contact || '';
            document.getElementById('institutionEmail').value = institution.email || '';
            document.getElementById('institutionIsActive').checked = institution.is_active !== false;
            
            // Set level checkboxes
            const levels = institution.level || [];
            const levelCheckboxes = document.querySelectorAll('input[type="checkbox"][id^="level"]');
            levelCheckboxes.forEach(checkbox => {
                checkbox.checked = levels.includes(checkbox.value);
            });
            
            document.getElementById('institutionModalTitle').textContent = 'Edit Institution';
            document.getElementById('institutionSubmitBtn').textContent = 'Update Institution';
            document.getElementById('addInstitutionModal').classList.add('active');
            
            showInstitutionMessage('Institution loaded for editing.', 'info');
        }
    } catch (err) {
        console.error('Error loading institution:', err);
        showInstitutionMessage('Error loading institution: ' + err.message, 'error');
    }
}

// Enhanced institution deletion
async function deleteInstitution(institutionId) {
    // Get institution name for confirmation
    let institutionName = 'this institution';
    try {
        const doc = await db.collection('education_institutions').doc(institutionId).get();
        if (doc.exists) {
            institutionName = doc.data().name || 'this institution';
        }
    } catch (err) {
        console.error('Error getting institution name:', err);
    }
    
    const confirmationMessage = `
        Are you sure you want to delete "${institutionName}"?
        
        This action will:
        • Remove the institution from the system
        • Delete all associated information
        • Cannot be undone
        
        Type "DELETE" to confirm:`;
    
    const userInput = prompt(confirmationMessage);
    if (userInput === 'DELETE') {
        try {
            await db.collection('education_institutions').doc(institutionId).delete();
            showInstitutionMessage(`"${institutionName}" has been successfully removed from the system.`, 'success');
            await loadInstitutions();
        } catch (err) {
            console.error('Error deleting institution:', err);
            showInstitutionMessage('Error deleting institution: ' + err.message, 'error');
        }
    } else if (userInput !== null) {
        showInstitutionMessage('Deletion cancelled. The institution was not deleted.', 'info');
    }
}

// Institution message display
function showInstitutionMessage(message, type = 'info') {
    // Remove any existing messages
    const existingMessage = document.querySelector('.institution-message');
    if (existingMessage) {
        existingMessage.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `institution-message institution-${type}-message`;
    messageDiv.textContent = message;
    
    // Add to document
    document.body.appendChild(messageDiv);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.remove();
        }
    }, 5000);
}

// Enhanced institution form submission
document.getElementById('institutionForm').onsubmit = async e => {
    e.preventDefault();
    
    const institutionId = document.getElementById('editingInstitutionId').value;
    const name = document.getElementById('institutionName').value.trim();
    const type = document.getElementById('institutionType').value;
    const address = document.getElementById('institutionAddress').value.trim();
    const principal = document.getElementById('institutionPrincipal').value.trim();
    const contact = document.getElementById('institutionContact').value.trim();
    const email = document.getElementById('institutionEmail').value.trim();
    const isActive = document.getElementById('institutionIsActive').checked;
    const submitBtn = document.getElementById('institutionSubmitBtn');

    // Get selected levels
    const levelCheckboxes = document.querySelectorAll('input[type="checkbox"][id^="level"]:checked');
    const levels = Array.from(levelCheckboxes).map(checkbox => checkbox.value);

    // Validate form
    if (!name || !type || !address || !principal) {
        showInstitutionMessage('Please fill in all required fields marked with *.', 'error');
        return;
    }
    
    if (levels.length === 0) {
        showInstitutionMessage('Please select at least one education level offered by the institution.', 'error');
        return;
    }
    
    // Validate email format if provided
    if (email && !isValidEmail(email)) {
        showInstitutionMessage('Please enter a valid email address format (e.g., info@school.edu.ph).', 'error');
        return;
    }

    try {
        // Show loading state
        submitBtn.classList.add('loading');
        submitBtn.disabled = true;
        submitBtn.textContent = institutionId ? 'Updating Institution...' : 'Adding Institution...';

        const institutionData = {
            name: name,
            type: type,
            level: levels,
            address: address,
            principal: principal,
            contact: contact || null,
            email: email || null,
            is_active: isActive,
            updated_at: new Date()
        };
        
        if (institutionId) {
            // Update existing institution
            await db.collection('education_institutions').doc(institutionId).update(institutionData);
            showInstitutionMessage('Institution updated successfully!', 'success');
        } else {
            // Add new institution
            institutionData.created_at = new Date();
            await db.collection('education_institutions').add(institutionData);
            showInstitutionMessage('Institution added successfully!', 'success');
        }
        
        // Close modal and reset form
        document.getElementById('addInstitutionModal').classList.remove('active');
        e.target.reset();
        
        // Reload institutions
        await loadInstitutions();

    } catch (err) {
        console.error('Error saving institution:', err);
        showInstitutionMessage('Error saving institution: ' + err.message, 'error');
    } finally {
        // Reset button state
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        submitBtn.textContent = institutionId ? 'Update Institution' : 'Add Institution';
    }
};

// Email validation helper
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}
   
    // Reset institution form
    function resetInstitutionForm() {
      document.getElementById('institutionForm').reset();
      document.getElementById('editingInstitutionId').value = '';
      document.getElementById('institutionIsActive').checked = true;
      
      // Clear all level checkboxes
      const levelCheckboxes = document.querySelectorAll('input[type="checkbox"][id^="level"]');
      levelCheckboxes.forEach(checkbox => {
        checkbox.checked = false;
      });
    }

    // Edit Institution
    document.getElementById('institutionsList').addEventListener('click', async (e) => {
      if (e.target.classList.contains('edit-institution')) {
        const institutionId = e.target.dataset.id;
        await loadInstitutionForEditing(institutionId);
      }
      
      if (e.target.classList.contains('delete-institution')) {
        const institutionId = e.target.dataset.id;
        await deleteInstitution(institutionId);
      }
    });

    // Update institution stats
    function updateInstitutionStats(count) {
      const statElement = document.getElementById('totalInstitutions');
      if (statElement) {
        statElement.textContent = count;
      }
    }



    // ==== UPDATE ADMIN CODE ====
    async function updateAdminCode() {
      const newCode = document.getElementById('newAdminCode').value.trim();
      if (!newCode) {
        alert('Please enter a new admin code.');
        return;
      }

      if (confirm('Change the admin access code?')) {
        try {
          currentAdminCode = newCode;
          alert('Admin code updated successfully! The new code is: ' + newCode);
          document.getElementById('newAdminCode').value = '';
        } catch (err) {
          alert('Error updating admin code: ' + err.message);
        }
      }
    }

    // ==== FILE PREVIEW ====
    document.getElementById('annFile').onchange = function (e) {
      const preview = document.getElementById('filePreview');
      preview.innerHTML = '';

      if (this.files && this.files[0]) {
        const file = this.files[0];
        if (file.type.startsWith('image/')) {
          const img = document.createElement('img');
          img.src = URL.createObjectURL(file);
          img.style.maxWidth = '200px';
          img.style.borderRadius = '8px';
          preview.appendChild(img);
        } else if (file.type === 'application/pdf') {
          const link = document.createElement('div');
          link.innerHTML = `📄 PDF: <strong>${file.name}</strong>`;
          preview.appendChild(link);
        }
      }
    };

    // Focus on code input when modal loads
    codeInput.focus();