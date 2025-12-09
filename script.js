

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";


const firebaseConfig = {
  apiKey: "AIzaSyDBhM3JcO7So0aWpvUkDYJvoLs6XYXqW7Y",
  authDomain: "ai-time-tracker-91795.firebaseapp.com",
  projectId: "ai-time-tracker-91795",
  storageBucket: "ai-time-tracker-91795.firebasestorage.app",
  messagingSenderId: "879325837506",
  appId: "1:879325837506:web:89bb33a725f98e020ba35b"
};

// Initialize Backend
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();


const loginScreen = document.getElementById("login-screen");
const appContainer = document.getElementById("app-container");
const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");

const datePicker = document.getElementById("date-picker");
const actName = document.getElementById("act-name");
const actCat = document.getElementById("act-category");
const actDur = document.getElementById("act-duration");
const addBtn = document.getElementById("add-btn");

const listView = document.getElementById("list-view");
const noDataMsg = document.getElementById("no-data-msg");
const progressBar = document.getElementById("progress-bar");
const remainingText = document.getElementById("remaining-time-text");
const analyzeBtn = document.getElementById("analyze-btn");

// Analytics Elements
const analyticsView = document.getElementById("analytics-view");
const closeAnalyticsBtn = document.getElementById("close-analytics");
const canvas = document.getElementById("myChart");
const statsList = document.getElementById("stats-list");


let currentDate = new Date().toISOString().split("T")[0]; // Defaults to Today
let activities = [];
let totalMinutes = 0;
let unsubscribe = null; // To stop listening when date changes

loginBtn.addEventListener("click", () => {
    signInWithPopup(auth, provider).catch((error) => alert("Login Failed: " + error.message));
});

logoutBtn.addEventListener("click", () => {
    signOut(auth).then(() => location.reload());
});

onAuthStateChanged(auth, (user) => {
    if (user) {
      
        loginScreen.classList.add("hidden");
        appContainer.classList.remove("hidden");
        datePicker.value = currentDate;
        listenToData(user.uid);
    } else {
    
        loginScreen.classList.remove("hidden");
        appContainer.classList.add("hidden");
    }
});




function listenToData(uid) {
    if (unsubscribe) unsubscribe(); 

  
    const docRef = doc(db, "users", uid, "days", currentDate);
    
    unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            activities = data.activities || [];
            totalMinutes = data.totalMinutes || 0;
            renderUI(true);
        } else {
            // Handle "No Data" state
            activities = [];
            totalMinutes = 0;
            renderUI(false);
        }
    });
}

//  Date Picker Change
datePicker.addEventListener("change", (e) => {
    currentDate = e.target.value;
    if (auth.currentUser) listenToData(auth.currentUser.uid);
});


addBtn.addEventListener("click", async () => {
    const name = actName.value.trim();
    const cat = actCat.value;
    const dur = parseInt(actDur.value);


    if (!name || isNaN(dur) || dur <= 0) return alert("Please enter valid details.");
    
 
    if (totalMinutes + dur > 1440) {
        return alert(`Time Limit Exceeded! You only have ${1440 - totalMinutes} minutes left today.`);
    }

    const newActivity = { id: Date.now(), title: name, category: cat, duration: dur };
    const newActivities = [...activities, newActivity];
    const newTotal = totalMinutes + dur;

    try {
        await setDoc(doc(db, "users", auth.currentUser.uid, "days", currentDate), {
            date: currentDate,
            activities: newActivities,
            totalMinutes: newTotal
        });
        // Clear Inputs
        actName.value = "";
        actDur.value = "";
    } catch (e) {
        console.error("Error saving data:", e);
        alert("Error saving data. Check console.");
    }
});


window.deleteActivity = async (id) => {
    if(!confirm("Delete this activity?")) return;
    
    const actToDelete = activities.find(a => a.id === id);
    const newActivities = activities.filter(a => a.id !== id);
    const newTotal = totalMinutes - actToDelete.duration;

    await setDoc(doc(db, "users", auth.currentUser.uid, "days", currentDate), {
        date: currentDate,
        activities: newActivities,
        totalMinutes: newTotal
    });
};


function renderUI(hasData) {
    listView.innerHTML = "";
    
    if (!hasData || activities.length === 0) {
        
        noDataMsg.classList.remove("hidden");
        listView.classList.add("hidden");
        analyzeBtn.disabled = true;
    } else {
        noDataMsg.classList.add("hidden");
        listView.classList.remove("hidden");
        analyzeBtn.disabled = false;
        
  
        activities.forEach(act => {
            const el = document.createElement("div");
           
            el.className = "flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border-l-4 border-indigo-500 fade-in hover:shadow-md transition";
            el.innerHTML = `
                <div>
                    <p class="font-bold text-slate-700">${act.title}</p>
                    <span class="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded uppercase tracking-wider">${act.category}</span>
                </div>
                <div class="flex items-center gap-4">
                    <span class="font-bold text-slate-800">${act.duration}m</span>
                    <button onclick="deleteActivity(${act.id})" class="text-slate-300 hover:text-red-500 transition text-xl">×</button>
                </div>
            `;
            listView.appendChild(el);
        });
    }


    const percentage = (totalMinutes / 1440) * 100;
    progressBar.style.width = `${percentage}%`;

    if(percentage > 90) progressBar.classList.replace('bg-indigo-500', 'bg-red-500');
    else progressBar.classList.replace('bg-red-500', 'bg-indigo-500');

    remainingText.innerText = `${1440 - totalMinutes}m`;
}


analyzeBtn.addEventListener("click", () => {
    analyticsView.classList.remove("hidden");
    renderChart();
});

closeAnalyticsBtn.addEventListener("click", () => {
    analyticsView.classList.add("hidden");
});

function renderChart() {
 
    const categories = {};
    activities.forEach(a => {
        categories[a.category] = (categories[a.category] || 0) + a.duration;
    });

    const ctx = canvas.getContext("2d");
    if (window.myChart instanceof Chart) window.myChart.destroy();


    const colors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#cbd5e1'];

    window.myChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(categories),
            datasets: [{
                data: Object.values(categories),
                backgroundColor: colors,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });

    statsList.innerHTML = "";
    Object.entries(categories).forEach(([cat, mins], index) => {
        const li = document.createElement("li");
        li.className = "flex justify-between items-center p-3 bg-slate-50 rounded-lg";
        li.innerHTML = `
            <span class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full" style="background:${colors[index % colors.length]}"></span>
                ${cat}
            </span>
            <span class="font-bold">${mins}m (${((mins/totalMinutes)*100).toFixed(1)}%)</span>
        `;
        statsList.appendChild(li);
    });
}