<script setup lang="ts">
import { onMounted, ref } from 'vue'

const apiStatus = ref('checking')
const token = ref(localStorage.getItem('vestra_token') || '')
const name = ref('')
const email = ref('')
const password = ref('')
const mode = ref<'login' | 'register'>('login')
const accountMessage = ref('')
const account = ref<{ name: string | null; email: string } | null>(null)
const profile = ref({
  bodyType: '',
  climate: '',
  budgetRange: '',
  size: '',
  fitPreference: '',
  comfortRestrictions: [] as string[],
  preferredStyles: [] as string[],
  dislikedStyles: [] as string[],
  preferredColors: [] as string[],
  dislikedColors: [] as string[],
})
const wardrobe = ref<any[]>([])
const outfits = ref<any[]>([])
const wardrobeItem = ref({
  name: '',
  category: 'tops',
  color: '',
  pattern: '',
  material: '',
  size: '',
  fit: '',
  season: [] as string[],
  warmth: '',
  condition: 'good',
  status: 'available',
  notes: '',
})
const weeklyStart = ref(new Date().toISOString().slice(0, 10))
const weeklyMood = ref('')
const weeklyOccasion = ref('')
const workspaceMessage = ref('')
const chatMessage = ref('')
const chatResponse = ref('')
const chatSessionId = ref<string | undefined>()
const purchaseRecommendations = ref<any[]>([])
const notificationPreference = ref({
  enabled: true,
  dailyTime: '08:00',
  weeklyDay: 1,
  weeklyTime: '09:00',
  quietHoursStart: '',
  quietHoursEnd: '',
  timezone: 'UTC',
})
const notifications = ref<any[]>([])
const scheduledJobs = ref<any[]>([])

const loadAccount = async () => {
  if (!token.value) return

  const response = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (!response.ok) {
    localStorage.removeItem('vestra_token')
    token.value = ''
    return
  }

  const result = await response.json()
  account.value = result.user

  const profileResponse = await fetch('/api/profile', {
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (profileResponse.ok) {
    const profileResult = await profileResponse.json()
    if (profileResult.profile) profile.value = profileResult.profile
  }
  await loadWardrobe()
  await loadOutfits()
  await loadPurchaseRecommendations()
  await loadNotifications()
}

const loadWardrobe = async () => {
  const response = await fetch('/api/wardrobe', {
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (response.ok) wardrobe.value = (await response.json()).items
}

const loadOutfits = async () => {
  const response = await fetch('/api/outfits', {
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (response.ok) outfits.value = (await response.json()).plans
}

const addWardrobeItem = async () => {
  workspaceMessage.value = ''
  const response = await fetch('/api/wardrobe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    },
    body: JSON.stringify(wardrobeItem.value),
  })
  const result = await response.json()
  if (!response.ok) {
    workspaceMessage.value = result.error || 'Unable to add wardrobe item'
    return
  }
  wardrobe.value.unshift(result.item)
  wardrobeItem.value = {
    name: '', category: 'tops', color: '', pattern: '', material: '',
    size: '', fit: '', season: [], warmth: '', condition: 'good',
    status: 'available', notes: '',
  }
  workspaceMessage.value = 'Wardrobe item added.'
}

const removeWardrobeItem = async (itemId: string) => {
  await fetch(`/api/wardrobe/${itemId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token.value}` },
  })
  wardrobe.value = wardrobe.value.filter((item) => item.id !== itemId)
}

const generateWeek = async () => {
  workspaceMessage.value = ''
  const response = await fetch('/api/outfits/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    },
    body: JSON.stringify({
      startDate: weeklyStart.value,
      days: 7,
      mood: weeklyMood.value,
      occasion: weeklyOccasion.value,
    }),
  })
  const result = await response.json()
  if (!response.ok) {
    workspaceMessage.value = result.error || 'Unable to generate outfits'
    return
  }
  await loadOutfits()
  workspaceMessage.value = 'Seven-day outfit plan generated.'
}

const updateOutfit = async (planId: string, status: string) => {
  await fetch(`/api/outfits/${planId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    },
    body: JSON.stringify({ status }),
  })
  await loadOutfits()
}

const sendChat = async () => {
  chatResponse.value = ''
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    },
    body: JSON.stringify({
      message: chatMessage.value,
      sessionId: chatSessionId.value,
    }),
  })
  const result = await response.json()
  if (!response.ok) {
    chatResponse.value = result.detail || result.error || 'Unable to contact the style assistant.'
    return
  }
  chatSessionId.value = result.sessionId
  chatResponse.value = result.message
  chatMessage.value = ''
}

const loadPurchaseRecommendations = async () => {
  const response = await fetch('/api/recommendations/purchases', {
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (response.ok) purchaseRecommendations.value = (await response.json()).recommendations
}

const loadNotifications = async () => {
  const [preferencesResponse, notificationsResponse, jobsResponse] = await Promise.all([
    fetch('/api/notifications/preferences', {
      headers: { Authorization: `Bearer ${token.value}` },
    }),
    fetch('/api/notifications', {
      headers: { Authorization: `Bearer ${token.value}` },
    }),
    fetch('/api/scheduled-jobs', {
      headers: { Authorization: `Bearer ${token.value}` },
    }),
  ])
  if (preferencesResponse.ok) {
    const result = await preferencesResponse.json()
    if (result.preference) notificationPreference.value = result.preference
  }
  if (notificationsResponse.ok) notifications.value = (await notificationsResponse.json()).notifications
  if (jobsResponse.ok) scheduledJobs.value = (await jobsResponse.json()).jobs
}

const saveNotificationPreferences = async () => {
  const response = await fetch('/api/notifications/preferences', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    },
    body: JSON.stringify({
      ...notificationPreference.value,
      quietHoursStart: notificationPreference.value.quietHoursStart || null,
      quietHoursEnd: notificationPreference.value.quietHoursEnd || null,
    }),
  })
  if (response.ok) {
    workspaceMessage.value = 'Notification preferences saved.'
    await loadNotifications()
  } else {
    workspaceMessage.value = 'Unable to save notification preferences.'
  }
}

const markNotificationRead = async (notificationId: string) => {
  await fetch(`/api/notifications/${notificationId}/read`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token.value}` },
  })
  await loadNotifications()
}

const exportAccount = async () => {
  const response = await fetch('/api/account/export', {
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (!response.ok) return
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'vestra-account-export.json'
  link.click()
  URL.revokeObjectURL(url)
}

const deleteAccount = async () => {
  if (!window.confirm('Permanently delete this account and all Vestra.ai data?')) return
  const response = await fetch('/api/account', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token.value}` },
  })
  if (response.ok) signOut()
}

const submitAuth = async () => {
  accountMessage.value = ''
  const response = await fetch(`/api/auth/${mode.value}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: name.value,
      email: email.value,
      password: password.value,
    }),
  })
  const result = await response.json()

  if (!response.ok) {
    accountMessage.value = result.error || 'Unable to continue'
    return
  }

  token.value = result.token
  localStorage.setItem('vestra_token', result.token)
  account.value = result.user
  password.value = ''
  await loadAccount()
}

const saveProfile = async () => {
  accountMessage.value = ''
  const response = await fetch('/api/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    },
    body: JSON.stringify(profile.value),
  })
  const result = await response.json()
  accountMessage.value = response.ok ? 'Style profile saved.' : (result.error || 'Unable to save profile')
}

const signOut = () => {
  token.value = ''
  account.value = null
  localStorage.removeItem('vestra_token')
}

onMounted(async () => {
  try {
    const response = await fetch('/api/health')
    if (!response.ok) throw new Error('API unavailable')

    const result = await response.json()
    apiStatus.value = result.status
  } catch {
    apiStatus.value = 'offline'
  }
  await loadAccount()
})
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <div>
        <p class="eyebrow">Vestra.ai</p>
        <h1>Good morning</h1>
      </div>
      <button class="status" type="button" :class="apiStatus">
        <span aria-hidden="true"></span>
        API {{ apiStatus }}
      </button>
    </header>

    <section class="hero-card">
      <div>
        <p class="card-label">Today</p>
        <h2>Your weekly style assistant</h2>
        <p>
          Upload your wardrobe, set the occasion, and build outfits from clothes
          you already own.
        </p>
      </div>
      <button type="button">Start wardrobe</button>
    </section>

    <section v-if="!account" class="account-card" aria-label="Account">
      <div>
        <p class="card-label">Account</p>
        <h2>{{ mode === 'login' ? 'Welcome back' : 'Create your account' }}</h2>
      </div>
      <form @submit.prevent="submitAuth">
        <label v-if="mode === 'register'">
          Name
          <input v-model="name" autocomplete="name" maxlength="100" required />
        </label>
        <label>
          Email
          <input v-model="email" type="email" autocomplete="email" required />
        </label>
        <label>
          Password
          <input v-model="password" type="password" autocomplete="current-password" minlength="8" required />
        </label>
        <button type="submit">{{ mode === 'login' ? 'Sign in' : 'Create account' }}</button>
        <button
          class="text-button"
          type="button"
          @click="mode = mode === 'login' ? 'register' : 'login'"
        >
          {{ mode === 'login' ? 'Create an account instead' : 'Sign in instead' }}
        </button>
      </form>
      <p v-if="accountMessage" class="form-message">{{ accountMessage }}</p>
    </section>

    <section v-else class="profile-card" aria-label="Style profile">
      <div class="profile-heading">
        <div>
          <p class="card-label">Style profile</p>
          <h2>{{ account.name || 'My style' }}</h2>
        </div>
        <button class="text-button" type="button" @click="signOut">Sign out</button>
      </div>
      <form @submit.prevent="saveProfile">
        <label>
          Body type
          <input v-model="profile.bodyType" maxlength="100" />
        </label>
        <label>
          Climate
          <input v-model="profile.climate" maxlength="100" />
        </label>
        <label>
          Budget range
          <input v-model="profile.budgetRange" maxlength="100" />
        </label>
        <label>
          Size
          <input v-model="profile.size" maxlength="100" />
        </label>
        <label>
          Fit preference
          <input v-model="profile.fitPreference" maxlength="100" />
        </label>
        <button type="submit">Save style profile</button>
      </form>
      <p v-if="accountMessage" class="form-message">{{ accountMessage }}</p>
    </section>

    <section v-if="account" class="workspace-grid" aria-label="Wardrobe and outfits">
      <article class="workspace-card">
        <p class="card-label">Digital wardrobe</p>
        <h2>Add a clothing item</h2>
        <form @submit.prevent="addWardrobeItem">
          <label>
            Item name
            <input v-model="wardrobeItem.name" maxlength="150" required />
          </label>
          <label>
            Category
            <select v-model="wardrobeItem.category">
              <option value="tops">Tops</option>
              <option value="bottoms">Bottoms</option>
              <option value="dresses">Dresses</option>
              <option value="footwear">Footwear</option>
              <option value="outerwear">Outerwear</option>
              <option value="accessories">Accessories</option>
            </select>
          </label>
          <label>
            Color
            <input v-model="wardrobeItem.color" maxlength="100" />
          </label>
          <label>
            Size
            <input v-model="wardrobeItem.size" maxlength="100" />
          </label>
          <label>
            Material
            <input v-model="wardrobeItem.material" maxlength="100" />
          </label>
          <label>
            Availability
            <select v-model="wardrobeItem.status">
              <option value="available">Available</option>
              <option value="laundry">Laundry</option>
              <option value="borrowed">Borrowed</option>
              <option value="reserved">Reserved</option>
              <option value="unsuitable">Unsuitable</option>
            </select>
          </label>
          <button type="submit">Add to wardrobe</button>
        </form>

        <div class="wardrobe-list">
          <article v-for="item in wardrobe" :key="item.id" class="wardrobe-item">
            <div>
              <h3>{{ item.name }}</h3>
              <p>{{ item.category }} · {{ item.color || 'No color set' }}</p>
              <span>{{ item.status }}</span>
            </div>
            <button type="button" @click="removeWardrobeItem(item.id)">Remove</button>
          </article>
        </div>
      </article>

      <article class="workspace-card">
        <p class="card-label">Weekly planner</p>
        <h2>Build your week</h2>
        <form class="plan-form" @submit.prevent="generateWeek">
          <label>
            Start date
            <input v-model="weeklyStart" type="date" required />
          </label>
          <label>
            Mood
            <input v-model="weeklyMood" placeholder="comfortable, elegant..." />
          </label>
          <label>
            Occasion
            <input v-model="weeklyOccasion" placeholder="casual, office, date night..." />
          </label>
          <button type="submit">Generate seven days</button>
        </form>

        <div class="outfit-list">
          <article v-for="plan in outfits" :key="plan.id" class="outfit-plan">
            <div class="plan-heading">
              <h3>{{ new Date(plan.planDate).toLocaleDateString() }}</h3>
              <span :class="plan.status">{{ plan.status }}</span>
            </div>
            <p>{{ plan.explanation }}</p>
            <div class="plan-items">
              <span v-for="entry in plan.items" :key="entry.id">{{ entry.item.name }}</span>
            </div>
            <div v-if="plan.status !== 'accepted'" class="plan-actions">
              <button type="button" @click="updateOutfit(plan.id, 'accepted')">Accept</button>
              <button type="button" @click="updateOutfit(plan.id, 'rejected')">Reject</button>
            </div>
          </article>
        </div>
      </article>
    </section>

    <p v-if="workspaceMessage" class="workspace-message">{{ workspaceMessage }}</p>

    <section v-if="account" class="assistant-grid" aria-label="AI assistant">
      <article class="workspace-card">
        <p class="card-label">Gemini assistant</p>
        <h2>Fine-tune today's style</h2>
        <form @submit.prevent="sendChat">
          <label class="chat-label">
            Ask Vestra.ai
            <textarea
              v-model="chatMessage"
              maxlength="4000"
              placeholder="Make this more formal, or suggest a casual date-night outfit..."
              required
            ></textarea>
          </label>
          <button type="submit">Ask assistant</button>
        </form>
        <div v-if="chatResponse" class="chat-response">
          {{ chatResponse }}
        </div>
      </article>

      <article class="workspace-card">
        <p class="card-label">Wardrobe gaps</p>
        <h2>Purchase recommendations</h2>
        <div v-if="purchaseRecommendations.length" class="outfit-list">
          <article v-for="item in purchaseRecommendations" :key="item.name" class="outfit-plan">
            <h3>{{ item.name }}</h3>
            <p>{{ item.reason }}</p>
          </article>
        </div>
        <p v-else class="form-message">No urgent wardrobe-gap purchase is identified.</p>
      </article>
    </section>

    <section v-if="account" class="automation-grid" aria-label="Automation and data">
      <article class="workspace-card">
        <p class="card-label">Notifications</p>
        <h2>Reminders and quiet hours</h2>
        <form @submit.prevent="saveNotificationPreferences">
          <label>
            Enable reminders
            <select v-model="notificationPreference.enabled">
              <option :value="true">Enabled</option>
              <option :value="false">Disabled</option>
            </select>
          </label>
          <label>
            Daily time
            <input v-model="notificationPreference.dailyTime" type="time" />
          </label>
          <label>
            Weekly day
            <select v-model="notificationPreference.weeklyDay">
              <option :value="0">Sunday</option>
              <option :value="1">Monday</option>
              <option :value="2">Tuesday</option>
              <option :value="3">Wednesday</option>
              <option :value="4">Thursday</option>
              <option :value="5">Friday</option>
              <option :value="6">Saturday</option>
            </select>
          </label>
          <label>
            Weekly time
            <input v-model="notificationPreference.weeklyTime" type="time" />
          </label>
          <button type="submit">Save reminders</button>
        </form>

        <div class="notification-list">
          <article v-for="notification in notifications" :key="notification.id">
            <div>
              <h3>{{ notification.title }}</h3>
              <p>{{ notification.body }}</p>
            </div>
            <button
              v-if="!notification.readAt"
              type="button"
              @click="markNotificationRead(notification.id)"
            >
              Mark read
            </button>
          </article>
        </div>
      </article>

      <article class="workspace-card">
        <p class="card-label">Data and account</p>
        <h2>Backups and privacy</h2>
        <p class="data-description">
          Export profile, wardrobe, outfits, chats, preferences, and notification settings.
        </p>
        <button type="button" @click="exportAccount">Export account data</button>
        <button class="danger-button" type="button" @click="deleteAccount">
          Permanently delete account
        </button>

        <h3 class="scheduled-heading">Scheduled jobs</h3>
        <div class="scheduled-list">
          <article v-for="job in scheduledJobs" :key="job.id">
            <span>{{ job.kind }}</span>
            <p>{{ new Date(job.scheduledAt).toLocaleString() }} · {{ job.status }}</p>
          </article>
        </div>
      </article>
    </section>

    <section class="feature-grid" aria-label="MVP features">
      <article>
        <span>01</span>
        <h3>Wardrobe</h3>
        <p>Catalog clothing with colors, fit, season, and availability.</p>
      </article>
      <article>
        <span>02</span>
        <h3>Outfit plans</h3>
        <p>Create a weekly routine matched to each occasion.</p>
      </article>
      <article>
        <span>03</span>
        <h3>Style assistant</h3>
        <p>Fine-tune recommendations using mood and preferences.</p>
      </article>
    </section>
  </main>
</template>
