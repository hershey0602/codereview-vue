<template>
  <section>
    <h1 tabindex="-1">页面不存在</h1>
    <div class="card">
      <p>请从导航选择页面，或返回学习总览。</p>
      <RouterLink class="btn" :to="{ name: 'dashboard' }"
        >返回学习总览</RouterLink
      >
    </div>
  </section>
</template>
