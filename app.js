
const SUPABASE_URL = "https://qzahmebndjsmgsutgbwk.supabase.co";
const SUPABASE_KEY = "sb_publishable_8dCxcMA67zJFCHiydNsEYg_GkFxOVgl";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const $ = (id) => document.getElementById(id);

// LOGIN
async function login() {
  const email = $("loginId").value.trim();
  const password = $("password").value;
  const message = $("message");
  const button = $("loginBtn");

  if (!email || !password) {
    message.textContent = "Enter email and password.";
    return;
  }

  button.disabled = true;
  message.textContent = "Checking login...";

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("full_name, role, member_id")
      .eq("id", data.user.id)
      .single();

    if (profileError) throw profileError;

    $("loginSection").hidden = true;
    $("dashboard").hidden = false;

    $("welcome").textContent = "Welcome " + profile.full_name;
    $("userRole").textContent = "Role: " + profile.role;

    if (profile.role === "admin") {
      $("memberManagement").hidden = false;
      await loadAdminDashboard();
      await loadMembers();
    } else {
      $("memberManagement").hidden = true;
      $("dashboardMessage").textContent =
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
  const message = $("dashboardMessage");

  try {
    const { count, error: memberError } = await supabaseClient
      .from("members")
      .select("*", { count: "exact", head: true });

    if (memberError) throw memberError;

    const { data: finances, error: financeError } = await supabaseClient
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
    }, { due: 0, paid: 0, pending: 0, donations: 0 });

    const money = value => "₹" + value.toLocaleString("en-IN");

    $("totalMembers").textContent = count ?? 0;
    $("totalDue").textContent = money(totals.due);
    $("totalPaid").textContent = money(totals.paid);
    $("totalPending").textContent = money(totals.pending);
    $("totalDonations").textContent = money(totals.donations);

    message.textContent = "Dashboard data loaded successfully.";

  } catch (error) {
    message.textContent = "Dashboard error: " + error.message;
  }
}

// VIEW ALL MEMBERS
async function loadMembers(searchTerm = "") {
  const tableBody = $("membersTableBody");
  const listMessage = $("memberListMessage");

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

      [
        index + 1,
        member.member_id,
        member.full_name,
        member.mobile || "-",
        member.joined_date || "-",
        member.status || "active"
      ].forEach(value => {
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

// SEARCH
async function searchMembers() {
  await loadMembers($("memberSearch").value.trim());
}

// SHOW ALL
async function showAllMembers() {
  $("memberSearch").value = "";
  await loadMembers();
}

// ADD MEMBER
async function addMember(event) {
  event.preventDefault();

  const button = $("addMemberBtn");
  const result = $("addMemberMessage");

  const fullName = $("newMemberName").value.trim();
  const mobile = $("newMemberMobile").value.trim();
  const email = $("newMemberEmail").value.trim();
  const joiningDate = $("newMemberJoiningDate").value;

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

    $("addMemberForm").reset();

    await loadAdminDashboard();
    await loadMembers();

  } catch (error) {
    result.textContent = "Unable to add member: " + error.message;
  } finally {
    button.disabled = false;
  }
}

// LOGOUT
async function logout() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    $("dashboardMessage").textContent = error.message;
    return;
  }

  $("dashboard").hidden = true;
  $("loginSection").hidden = false;
  $("message").textContent = "Logged out.";
  $("password").value = "";
}

// BUTTON CONNECTIONS
$("loginBtn").addEventListener("click", login);
$("searchMemberBtn").addEventListener("click", searchMembers);
$("showAllMembersBtn").addEventListener("click", showAllMembers);
$("addMemberForm").addEventListener("submit", addMember);
$("logoutBtn").addEventListener("click", logout);

console.log("LEGEND GROUPS VKK loaded successfully.");
