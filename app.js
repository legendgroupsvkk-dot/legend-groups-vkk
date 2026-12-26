
const SUPABASE_URL = "https://qzahmebndjsmgsutgbwk.supabase.co";
const SUPABASE_KEY = "sb_publishable_8dCxcMA67zJFCHiydNsEYg_GkFxOVgl";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const loginButton = document.getElementById("loginBtn");
const message = document.getElementById("message");

// LOGIN
loginButton.addEventListener("click", async () => {
  const email = document.getElementById("loginId").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    message.textContent = "Enter email and password.";
    return;
  }

  loginButton.disabled = true;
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

    document.getElementById("loginSection").hidden = true;
    document.getElementById("dashboard").hidden = false;

    document.getElementById("welcome").textContent =
      "Welcome " + profile.full_name;

    document.getElementById("userRole").textContent =
      "Role: " + profile.role;

    if (profile.role === "admin") {
      document.getElementById("memberManagement").hidden = false;
      await loadAdminDashboard();
      await loadMembers();
    } else {
      document.getElementById("memberManagement").hidden = true;
      document.getElementById("dashboardMessage").textContent =
        "Member dashboard will be available soon.";
    }

  } catch (error) {
    message.textContent = "Login failed: " + error.message;
  } finally {
    loginButton.disabled = false;
  }
});

// ADMIN DASHBOARD
async function loadAdminDashboard() {
  const dashboardMessage =
    document.getElementById("dashboardMessage");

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

    const totals = finances.reduce((sum, row) => {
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

    document.getElementById("totalMembers").textContent = count ?? 0;
    document.getElementById("totalDue").textContent = money(totals.due);
    document.getElementById("totalPaid").textContent = money(totals.paid);
    document.getElementById("totalPending").textContent = money(totals.pending);
    document.getElementById("totalDonations").textContent = money(totals.donations);

    dashboardMessage.textContent =
      "Dashboard data loaded successfully.";

  } catch (error) {
    dashboardMessage.textContent =
      "Dashboard data error: " + error.message;
  }
}

// VIEW ALL MEMBERS
async function loadMembers(searchTerm = "") {
  const tableBody =
    document.getElementById("membersTableBody");

  const listMessage =
    document.getElementById("memberListMessage");

  tableBody.innerHTML = "";
  listMessage.textContent = "Loading members...";

  try {
    let query = supabaseClient
      .from("members")
      .select("member_id, full_name, mobile, joined_date, status")
      .order("member_id", { ascending: true });

    if (searchTerm) {
      const safeTerm = searchTerm
        .replace(/[%_,()]/g, " ")
        .trim();

      if (safeTerm) {
        query = query.or(
          `member_id.ilike.%${safeTerm}%,full_name.ilike.%${safeTerm}%`
        );
      }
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
    listMessage.textContent =
      "Unable to load members: " + error.message;

    tableBody.innerHTML =
      '<tr><td colspan="6">Error loading members.</td></tr>';
  }
}

// SEARCH MEMBER
document.getElementById("searchMemberBtn")
  .addEventListener("click", async () => {

    const searchTerm =
      document.getElementById("memberSearch").value.trim();

    await loadMembers(searchTerm);
  });

// SHOW ALL MEMBERS
document.getElementById("showAllMembersBtn")
  .addEventListener("click", async () => {

    document.getElementById("memberSearch").value = "";

    await loadMembers();
  });

// ADD NEW MEMBER
document.getElementById("addMemberForm")
  .addEventListener("submit", async (event) => {

    event.preventDefault();

    const button = document.getElementById("addMemberBtn");
    const result = document.getElementById("addMemberMessage");

    const fullName =
      document.getElementById("newMemberName").value.trim();

    const mobile =
      document.getElementById("newMemberMobile").value.trim();

    const email =
      document.getElementById("newMemberEmail").value.trim();

    const joiningDate =
      document.getElementById("newMemberJoiningDate").value;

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
        "Member added successfully! Member ID: " +
        data.member_id;

      document.getElementById("addMemberForm").reset();

      await loadAdminDashboard();
      await loadMembers();

    } catch (error) {
      result.textContent =
        "Unable to add member: " + error.message;
    } finally {
      button.disabled = false;
    }
  });

// LOGOUT
document.getElementById("logoutBtn")
  .addEventListener("click", async () => {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      document.getElementById("dashboardMessage").textContent =
        error.message;
      return;
    }

    document.getElementById("dashboard").hidden = true;
    document.getElementById("loginSection").hidden = false;

    document.getElementById("message").textContent = "Logged out.";
    document.getElementById("password").value = "";
  });
