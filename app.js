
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
  const button = $("loginBtn");

  if (!email || !password) {
    $("message").textContent = "Enter email and password.";
    return;
  }

  button.disabled = true;
  $("message").textContent = "Checking login...";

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
    $("message").textContent = "Login failed: " + error.message;
  } finally {
    button.disabled = false;
  }
}

// ADMIN DASHBOARD
async function loadAdminDashboard() {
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

    $("dashboardMessage").textContent =
      "Dashboard data loaded successfully.";

  } catch (error) {
    $("dashboardMessage").textContent =
      "Dashboard error: " + error.message;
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
      .select("id, member_id, full_name, mobile, email, joined_date, status")
      .order("member_id", { ascending: true });

    if (searchTerm.trim()) {
      const term = searchTerm.trim().replace(/[%\_,()]/g, " ");

      query = query.or(
        `member_id.ilike.%${term}%,full_name.ilike.%${term}%`
      );
    }

    const { data, error } = await query;

    if (error) throw error;

    if (!data || data.length === 0) {
      tableBody.innerHTML =
        '<tr><td colspan="7">No members found.</td></tr>';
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

      const actionCell = document.createElement("td");

      if (member.status === "inactive") {
        const activeButton = document.createElement("button");
        activeButton.type = "button";
        activeButton.textContent = "Make Active";

        activeButton.addEventListener("click", () => {
          makeMemberActive(member);
        });

        actionCell.appendChild(activeButton);

      } else {
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit";

        editButton.addEventListener("click", () => {
          openEditMember(member);
        });

        const inactiveButton = document.createElement("button");
        inactiveButton.type = "button";
        inactiveButton.textContent = "Make Inactive";

        inactiveButton.addEventListener("click", () => {
          makeMemberInactive(member);
        });

        actionCell.appendChild(editButton);
        actionCell.appendChild(inactiveButton);
      }

      row.appendChild(actionCell);
      tableBody.appendChild(row);
    });

    listMessage.textContent =
      "Showing " + data.length + " member(s).";

  } catch (error) {
    console.error(error);

    listMessage.textContent =
      "Unable to load members: " + error.message;

    tableBody.innerHTML =
      '<tr><td colspan="7">Error loading members.</td></tr>';
  }
}

// OPEN EDIT FORM
function openEditMember(member) {
  $("editMemberSection").hidden = false;

  $("editMemberId").value = member.id;
  $("editMemberCode").value = member.member_id;
  $("editMemberName").value = member.full_name;
  $("editMemberMobile").value = member.mobile || "";
  $("editMemberEmail").value = member.email || "";
  $("editMemberJoiningDate").value = member.joined_date || "";

  $("editMemberMessage").textContent = "";

  $("editMemberSection").scrollIntoView({
    behavior: "smooth"
  });
}

// SAVE EDITED MEMBER
async function saveMember(event) {
  event.preventDefault();

  const button = $("saveMemberBtn");
  const result = $("editMemberMessage");
  const id = $("editMemberId").value;

  button.disabled = true;
  result.textContent = "Saving changes...";

  try {
    const { error } = await supabaseClient
      .from("members")
      .update({
        full_name: $("editMemberName").value.trim(),
        mobile: $("editMemberMobile").value.trim() || null,
        email: $("editMemberEmail").value.trim() || null,
        joined_date: $("editMemberJoiningDate").value
      })
      .eq("id", id);

    if (error) throw error;

    result.textContent = "Member details updated successfully.";

    $("editMemberSection").hidden = true;

    await loadMembers();
    await loadAdminDashboard();

  } catch (error) {
    result.textContent =
      "Unable to update member: " + error.message;
  } finally {
    button.disabled = false;
  }
}

// CANCEL EDIT
function cancelEdit() {
  $("editMemberForm").reset();
  $("editMemberSection").hidden = true;
}

// MAKE MEMBER INACTIVE
async function makeMemberInactive(member) {
  const confirmAction = confirm(
    "Make " + member.full_name +
    " (" + member.member_id + ") inactive? " +
    "Their financial history will be preserved."
  );

  if (!confirmAction) return;

  $("memberListMessage").textContent =
    "Updating member status...";

  try {
    const { error } = await supabaseClient
      .from("members")
      .update({
        status: "inactive",
        inactive_date: new Date().toISOString().slice(0, 10)
      })
      .eq("id", member.id);

    if (error) throw error;

    $("memberListMessage").textContent =
      member.member_id + " is now inactive.";

    await loadMembers();
    await loadAdminDashboard();

  } catch (error) {
    $("memberListMessage").textContent =
      "Unable to update status: " + error.message;
  }
}

// MAKE MEMBER ACTIVE
async function makeMemberActive(member) {
  const confirmAction = confirm(
    "Make " + member.full_name +
    " (" + member.member_id + ") active again?"
  );

  if (!confirmAction) return;

  $("memberListMessage").textContent =
    "Activating member...";

  try {
    const { error } = await supabaseClient
      .from("members")
      .update({
        status: "active",
        inactive_date: null
      })
      .eq("id", member.id);

    if (error) throw error;

    $("memberListMessage").textContent =
      member.member_id + " is now active.";

    await loadMembers();
    await loadAdminDashboard();

  } catch (error) {
    $("memberListMessage").textContent =
      "Unable to activate member: " + error.message;
  }
}

// ADD NEW MEMBER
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

    await loadMembers();
    await loadAdminDashboard();

  } catch (error) {
    result.textContent =
      "Unable to add member: " + error.message;
  } finally {
    button.disabled = false;
  }
}

// SEARCH MEMBER
async function searchMembers() {
  await loadMembers($("memberSearch").value.trim());
}

// SHOW ALL MEMBERS
async function showAllMembers() {
  $("memberSearch").value = "";
  await loadMembers();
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

// CONNECT BUTTONS
$("loginBtn").addEventListener("click", login);
$("searchMemberBtn").addEventListener("click", searchMembers);
$("showAllMembersBtn").addEventListener("click", showAllMembers);
$("addMemberForm").addEventListener("submit", addMember);
$("editMemberForm").addEventListener("submit", saveMember);
$("cancelEditBtn").addEventListener("click", cancelEdit);
$("logoutBtn").addEventListener("click", logout);

console.log("LEGEND GROUPS VKK loaded successfully.");
