<template>
  <main class="auth-layout">
    <header class="auth-brand">
      <WorkspaceBrand />
      <span
        class="border-s border-default ps-space-lg text-heading font-medium tracking-tight text-highlighted"
      >Observed</span>
    </header>
    <UColorModeButton
      class="auth-theme"
      color="neutral"
      variant="ghost"
      aria-label="Change appearance"
    />
    <aside
      class="auth-story"
      aria-label="About Observed"
    >
      <div class="auth-story-content">
        <p class="auth-eyebrow">
          Structural Health Monitoring
        </p>
        <h2 class="auth-headline">
          Monitor structures.<br><span class="text-primary">Track sensor data.</span>
        </h2>
        <p class="auth-story-description">
          Track sensor readings across your buildings, bridges, and structures.<br>Explore trends
          and get notified when thresholds are reached.
        </p>
        <AuthIllustration />
      </div>
      <ul class="auth-features">
        <li>
          <UIcon
            name="i-lucide-radio"
            class="size-icon-sm text-primary"
          /><span>Sensor data</span>
        </li>
        <li>
          <UIcon
            name="i-lucide-chart-no-axes-combined"
            class="size-icon-sm text-primary"
          /><span>Visual trends</span>
        </li>
        <li>
          <UIcon
            name="i-lucide-bell"
            class="size-icon-sm text-primary"
          /><span>Threshold alerts</span>
        </li>
      </ul>
    </aside>
    <section
      class="auth-entry"
      aria-labelledby="auth-title"
    >
      <div class="auth-form-container">
        <slot />
      </div>
    </section>
  </main>
</template>
