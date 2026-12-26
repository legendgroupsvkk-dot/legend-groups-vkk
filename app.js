
const SUPABASE_URL = "https://qzahmebndjsmgsutgbwk.supabase.co";
const SUPABASE_KEY = "YOUR_EXISTING_PUBLISHABLE_KEY";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

// GET HTML ELEMENTS
const getElement = (id) => document.getElementById(id);

// LOGIN
async function login() {
  const email = getElement("loginId").value.trim();
  const password = getElement("password").value;
  const message = getElement("message");
  const button = getElement("loginBtn");

  if (!email || !password) {
    message.textContent = "Enter email and password.";
    return;
  }

  button.disabled = true;
  message.textContent = "Checking login...";

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("full_name, role, member_id")
        .eq("id", data.user.id)
        .single();

    if (profileError) throw profileError;

    getElement("loginSection").hidden = true;
    getElement("dashboard").hidden = false;

    getElement("welcome").textContent =
      "Welcome " + profile.full_name;

    getElement("userRole").textContent =
      "Role: " + profile.role;

    if (profile.role === "admin") {
      getElement("memberManagement").hidden = false;

      await loadAdminDashboard();
      await loadMembers();

    } else {
      getElement("memberManagement").hidden = true;

      getElement("dashboardMessage").textContent =
        "Member dashboard will be available soon.";
    }

  } catch (error) {
    message.textContent = "Login failed: " + error.message;
  } finally {
    button.disabled = false;
  }
}

// ADMIN DASHBOARD
async function loadAdminDashboard() {
  const message = getElement("dashboardMessage");

  try {
    const { count, error: memberError } =
      await supabaseClient
        .from("members")
        .select("*", { count: "exact", head: true });

    if (memberError) throw memberError;

    const { data: finances, error: financeError } =
      await supabaseClient
        .from("member_financial_summary")
        .select(
          "total_subscription_due, total_subscription_paid, total_subscription_pending, total_donations"
        );

    if (financeError) throw financeError;

    const totals = (finances || []).reduce((sum, row) => {
      sum.due += Number(row.total_subscription_due || 0);
      sum.paid += Number(row.total_subscription_paid || 0);
      sum.pending += Number(row.total_subscription_pending || 0);
      sum.donations += Number(row.total_donations || 0);
      return sum;
    }, {
      due: 0,
      paid: 0,
      pending: 0,
      donations: 0
    });

    const money = value =>
      "₹" + value.toLocaleString("en-IN");

    getElement("totalMembers").textContent = count ?? 0;
    getElement("totalDue").textContent = money(totals.due);
    getElement("totalPaid").textContent = money(totals.paid);
    getElement("totalPending").textContent = money(totals.pending);
    getElement("totalDonations").textContent =
      money(totals.donations);

    message.textContent = "Dashboard data loaded successfully.";

  } catch (error) {
    message.textContent =
      "Dashboard error: " + error.message;
  }
}

// VIEW ALL MEMBERS
async function loadMembers(searchTerm = "") {
  const tableBody = getElement("membersTableBody");
  const listMessage = getElement("memberListMessage");

  if (!tableBody || !listMessage) {
    console.error("Member table HTML elements not found.");
    return;
  }

  tableBody.innerHTML = "";
  listMessage.textContent = "Loading members...";

  try {
    let query = supabaseClient
      .from("members")
      .select("member_id, full_name, mobile, joined_date, status")
      .order("member_id", { ascending: true });

    if (searchTerm.trim()) {
      const term = searchTerm.trim().replace(/[%_,()]/g, " ");

      query = query.or(
        `member_id.ilike.%${term}%,full_name.ilike.%${term}%`
      );
    }

    const { data, error } = await query;

    if (error) throw error;

    if (!data || data.length === 0) {
      tableBody.innerHTML =
        '<tr><td colspan="6">No members found.</td></tr>';

      listMessage.textContent = "No matching members.";
      return;
    }

    data.forEach((member, index) => {
      const row = document.createElement("tr");

      const values = [
        index + 1,
        member.member_id,
        member.full_name,
        member.mobile || "-",
        member.joined_date || "-",
        member.status || "active"
      ];

      values.forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });

      tableBody.appendChild(row);
    });

    listMessage.textContent =
      "Showing " + data.length + " member(s).";

  } catch (error) {
    console.error("Member loading error:", error);

    listMessage.textContent =
      "Unable to load members: " + error.message;

    tableBody.innerHTML =
      '<tr><td colspan="6">Error loading members.</td></tr>';
  }
}

// SEARCH MEMBER
async function searchMembers() {
  const searchTerm = getElement("memberSearch").value.trim();
  await loadMembers(searchTerm);
}

// SHOW ALL MEMBERS
async function showAllMembers() {
  getElement("memberSearch").value = "";
  await loadMembers();
}

// ADD NEW MEMBER
async function addMember(event) {
  event.preventDefault();

  const button = getElement("addMemberBtn");
  const result = getElement("addMemberMessage");

  const fullName = getElement("newMemberName").value.trim();
  const mobile = getElement("newMemberMobile").value.trim();
  const email = getElement("newMemberEmail").value.trim();
  const joiningDate = getElement("newMemberJoiningDate").value;

  if (!fullName || !joiningDate) {
    result.textContent = "Name and joining date are required.";
    return;
  }

  button.disabled = true;
  result.textContent = "Adding member...";

  try {
    const { data, error } = await supabaseClient
      .from("members")
      .insert({
        full_name: fullName,
        mobile: mobile || null,
        email: email || null,
        joined_date: joiningDate,
        status: "active"
      })
      .select("member_id, full_name")
      .single();

    if (error) throw error;

    result.textContent =
      "Member added successfully! Member ID: " + data.member_id;

    getElement("addMemberForm").reset();

    await loadAdminDashboard();
    await loadMembers();

  } catch (error) {
    result.textContent =
      "Unable to add member: " + error.message;
  } finally {
    button.disabled = false;
  }
}

// LOGOUT
async function logout() {
  const message = getElement("dashboardMessage");

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    message.textContent = "Logout error: " + error.message;
    return;
  }

  getElement("dashboard").hidden = true;
  getElement("loginSection").hidden = false;

  getElement("message").textContent = "Logged out.";
  getElement("password").value = "";
}

// CONNECT BUTTONS
getElement("loginBtn").addEventListener("click", login);

getElement("searchMemberBtn").addEventListener(
  "click",
  searchMembers
);

getElement("showAllMembersBtn").addEventListener(
  "click",
  showAllMembers
);

getElement("addMemberForm").addEventListener(
  "submit",
  addMember
);

getElement("logoutBtn").addEventListener("click", logout);

console.log("LEGEND GROUPS VKK app.js loaded successfully.");
