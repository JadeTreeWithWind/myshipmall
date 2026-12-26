<script setup lang="ts">
definePageMeta({ layout: false });
useHead({ title: "登入中", meta: [{ name: "robots", content: "noindex" }] });

const supabase = useSupabase();

onMounted(async () => {
  let redirect = "/";
  try {
    const { error } = await supabase.auth.getSession();
    if (error) throw error;
    redirect = localStorage.getItem("auth:redirect") ?? "/";
    localStorage.removeItem("auth:redirect");
  } catch (err) {
    console.error("[auth]", err); // 登入失敗也要離開這頁，不能一直轉圈
  }
  // 只允許站內路徑
  window.location.replace(/^\/(?![/\\])/.test(redirect) ? redirect : "/");
});
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center gap-4">
    <span class="loading loading-spinner loading-lg text-primary" />
    <p class="text-base-content/60 text-sm">登入中，請稍候…</p>
  </div>
</template>
