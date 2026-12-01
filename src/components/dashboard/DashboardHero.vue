<script setup>
import AppIcon from '../common/AppIcon.vue'
</script>
<template>
  <section class="workspace-hero">
    <div class="hero-copy">
      <p class="hero-kicker">A LITTLE BETTER, EVERY REVIEW</p>
      <h1 tabindex="-1" aria-label="学习总览">
        错题不是终点，<br />理解才是下一站。
      </h1>
      <p>把散落的题目，整理成属于自己的知识地图。</p>
      <div class="hero-actions">
        <RouterLink class="btn" :to="{ name: 'question-create' }"
          ><AppIcon name="plus" />新建错题</RouterLink
        ><RouterLink
          class="btn secondary"
          :to="{ name: 'review', query: { mode: 'due' } }"
          ><AppIcon name="clock" />开始复习</RouterLink
        >
      </div>
    </div>
    <div class="hero-art" aria-hidden="true">
      <div class="orbit orbit-one" />
      <div class="orbit orbit-two" />
      <div class="art-chip chip-one">{ learn }</div>
      <div class="art-center">
        <AppIcon name="code" :size="52" /><small>CodeReview</small>
      </div>
      <div class="art-chip chip-two">✓ understood</div>
      <span class="spark-one">✦</span><span class="spark-two">✧</span>
    </div>
  </section>
</template>
<style scoped>
.workspace-hero {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  overflow: hidden;
  background: linear-gradient(115deg, #ebedfc, #f1edfc 50%, #f7f6ff);
  border: 1px solid #e0ddf6;
  border-radius: 21px;
  min-height: 254px;
  padding: 34px 38px;
}
.hero-kicker {
  font-size: 11px;
  letter-spacing: 2px;
  color: #8e84b4;
  margin: 0;
}
.workspace-hero h1 {
  font-size: 33px;
  color: #3a3b66;
  letter-spacing: -0.7px;
  line-height: 1.45;
  margin: 10px 0;
}
.hero-copy > p:last-of-type {
  color: #756c8b;
  font-size: 14px;
  margin-bottom: 23px;
}
.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.hero-art {
  width: 285px;
  height: 220px;
  position: relative;
  flex-shrink: 0;
}
.orbit {
  position: absolute;
  border: 1px solid #d6d0ed;
  border-radius: 50%;
  inset: 15px 30px;
  transform: rotate(-24deg);
}
.orbit-two {
  inset: 44px 0;
  transform: rotate(20deg);
}
.art-center {
  width: 112px;
  height: 112px;
  position: absolute;
  left: 85px;
  top: 53px;
  border-radius: 30px;
  background: linear-gradient(135deg, #9f91e7, #6c5dc4);
  color: #fff;
  box-shadow:
    16px 20px 30px #7661bb2b,
    inset 0 2px 2px #fff8;
  transform: rotate(-10deg);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
}
.art-center small {
  font-size: 11px;
}
.art-chip {
  position: absolute;
  background: #ffffffd9;
  padding: 10px 15px;
  border-radius: 11px;
  font: 13px/1.5 var(--cr-font-code);
  box-shadow: 0 8px 24px #665a9c14;
  border: 1px solid #fff;
  color: #8e81b4;
  z-index: 1;
}
.chip-one {
  top: 20px;
  left: 7px;
  transform: rotate(-8deg);
}
.chip-two {
  bottom: 17px;
  right: 0;
  transform: rotate(5deg);
  color: #5c8b77;
}
.spark-one {
  position: absolute;
  right: 24px;
  top: 19px;
  color: #baa2db;
  font-size: 32px;
}
.spark-two {
  position: absolute;
  left: 35px;
  bottom: 19px;
  color: #9bbebc;
  font-size: 23px;
}
@media (max-width: 1199px) {
  .hero-art {
    width: 230px;
    transform: scale(0.85);
    transform-origin: right center;
  }
  .workspace-hero {
    padding: 28px;
  }
  .workspace-hero h1 {
    font-size: 29px;
  }
}
@media (max-width: 767px) {
  .workspace-hero {
    padding: 24px;
    min-height: 268px;
  }
  .hero-art {
    position: absolute;
    right: -65px;
    top: 16px;
    opacity: 0.25;
    transform: scale(0.7);
  }
  .hero-copy {
    position: relative;
    z-index: 1;
  }
  .workspace-hero h1 {
    font-size: 27px;
  }
  .hero-kicker {
    font-size: 10px;
  }
  .hero-copy > p:last-of-type {
    max-width: 230px;
  }
  .hero-actions {
    gap: 8px;
  }
  .hero-actions .btn {
    padding: 9px 11px;
    font-size: 14px;
  }
}
</style>
