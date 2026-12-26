
const SUPABASE_URL = "https://qzahmebndjsmgsutgbwk.supabase.co";
const SUPABASE_KEY = "sb_publishable_8dCxcMA67zJFCHiydNsEYg_GkFxOVgl";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const loginButton = document.getElementById("loginBtn");
const message = document.getElementById("message");

if (loginButton) {
  loginButton.addEventListener("click", async () => {
    const loginId = document.getElementById("loginId").value.trim();
    const password = document.getElementById("password").value;

    if (!loginId || !password) {
      message.textContent = "Please enter email and password.";
      return;
    }

    message.textContent = "Checking login...";
    loginButton.disabled = true;

    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: loginId,
        password: password
      });

      if (error) throw error;

      const { data: profile, error: profileError } =
        await supabaseClient
          .from("profiles")
          .select("full_name, role, member_id")
          .eq("id", data.user.id)
          .single();

      if (profileError) throw profileError;

      message.textContent =
        "Welcome " + profile.full_name + "! Role: " + profile.role;

    } catch (error) {
      message.textContent = "Login failed: " + error.message;
    } finally {
      loginButton.disabled = false;
    }
  });
} else {
  console.error("Login button not found");
}
