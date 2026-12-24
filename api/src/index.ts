import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import { PrismaClient } from '@prisma/client'
import { z } from 'zod'
import {
  createToken,
  hashPassword,
  requireAuth,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.js'
import { generateGeminiResponse } from './gemini.js'

dotenv.config()

export const app = express()
export const prisma = new PrismaClient()

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '10mb' }))

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
})

const loginSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
})

const profileSchema = z.object({
  bodyType: z.string().trim().max(100).optional().nullable(),
  climate: z.string().trim().max(100).optional().nullable(),
  budgetRange: z.string().trim().max(100).optional().nullable(),
  size: z.string().trim().max(100).optional().nullable(),
  fitPreference: z.string().trim().max(100).optional().nullable(),
  comfortRestrictions: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  preferredStyles: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  dislikedStyles: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  preferredColors: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  dislikedColors: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
})

const wardrobeSchema = z.object({
  name: z.string().trim().min(1).max(150),
  category: z.string().trim().min(1).max(100),
  color: z.string().trim().max(100).optional().nullable(),
  pattern: z.string().trim().max(100).optional().nullable(),
  material: z.string().trim().max(100).optional().nullable(),
  size: z.string().trim().max(100).optional().nullable(),
  fit: z.string().trim().max(100).optional().nullable(),
  season: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  warmth: z.string().trim().max(100).optional().nullable(),
  condition: z.enum(['new', 'good', 'worn', 'damaged']).default('good'),
  status: z.enum(['available', 'laundry', 'borrowed', 'reserved', 'unsuitable', 'donated']).default('available'),
  notes: z.string().trim().max(1000).optional().nullable(),
  purchaseDate: z.string().datetime().optional().nullable(),
})

const generateSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.number().int().min(1).max(14).default(7),
  mood: z.string().trim().max(100).optional(),
  occasion: z.string().trim().max(100).optional(),
})

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'vestra.ai-api' })
})

app.post('/api/auth/register', async (request, response) => {
  const parsed = registerSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid registration details' })
    return
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  })
  if (existing) {
    response.status(409).json({ error: 'An account already exists for this email' })
    return
  }

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
    },
  })

  response.status(201).json({
    token: createToken(user.id),
    user: { id: user.id, name: user.name, email: user.email },
  })
})

app.post('/api/auth/login', async (request, response) => {
  const parsed = loginSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid login details' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  })
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    response.status(401).json({ error: 'Email or password is incorrect' })
    return
  }

  response.json({
    token: createToken(user.id),
    user: { id: user.id, name: user.name, email: user.email },
  })
})

app.get('/api/auth/me', requireAuth, async (request: AuthenticatedRequest, response) => {
  const user = await prisma.user.findUnique({
    where: { id: request.userId },
    select: { id: true, name: true, email: true },
  })
  if (!user) {
    response.status(404).json({ error: 'Account not found' })
    return
  }
  response.json({ user })
})

app.get('/api/profile', requireAuth, async (request: AuthenticatedRequest, response) => {
  const profile = await prisma.styleProfile.findUnique({
    where: { userId: request.userId },
  })
  response.json({ profile })
})

app.put('/api/profile', requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = profileSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid profile details' })
    return
  }

  const profile = await prisma.styleProfile.upsert({
    where: { userId: request.userId },
    update: parsed.data,
    create: {
      userId: request.userId!,
      ...parsed.data,
    },
  })
  response.json({ profile })
})

const notificationPreferenceSchema = z.object({
  enabled: z.boolean().default(true),
  dailyTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('08:00'),
  weeklyDay: z.number().int().min(0).max(6).default(1),
  weeklyTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('09:00'),
  quietHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().nullable(),
  quietHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().nullable(),
  timezone: z.string().trim().min(1).max(100).default('UTC'),
})

function nextTimeOfDay(time: string, weeklyDay?: number): Date {
  const [hours, minutes] = time.split(':').map(Number)
  const result = new Date()
  result.setUTCSeconds(0, 0)
  result.setUTCHours(hours!, minutes!)
  if (weeklyDay !== undefined) {
    const distance = (weeklyDay - result.getUTCDay() + 7) % 7
    result.setUTCDate(result.getUTCDate() + distance)
  }
  if (result <= new Date()) result.setUTCDate(result.getUTCDate() + (weeklyDay === undefined ? 1 : 7))
  return result
}

app.get('/api/notifications/preferences', requireAuth, async (request: AuthenticatedRequest, response) => {
  const preference = await prisma.notificationPreference.findUnique({
    where: { userId: request.userId },
  })
  response.json({ preference })
})

app.put('/api/notifications/preferences', requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = notificationPreferenceSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid notification preferences' })
    return
  }

  const preference = await prisma.notificationPreference.upsert({
    where: { userId: request.userId },
    update: parsed.data,
    create: { userId: request.userId!, ...parsed.data },
  })

  await prisma.scheduledJob.deleteMany({
    where: { userId: request.userId, status: 'pending' },
  })
  if (preference.enabled) {
    await prisma.scheduledJob.createMany({
      data: [
        { userId: request.userId!, kind: 'daily-outfit', scheduledAt: nextTimeOfDay(preference.dailyTime) },
        { userId: request.userId!, kind: 'weekly-plan', scheduledAt: nextTimeOfDay(preference.weeklyTime, preference.weeklyDay) },
      ],
      skipDuplicates: true,
    })
  }
  response.json({ preference })
})

app.get('/api/notifications', requireAuth, async (request: AuthenticatedRequest, response) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: request.userId },
    orderBy: { sentAt: 'desc' },
  })
  response.json({ notifications })
})

app.patch('/api/notifications/:notificationId/read', requireAuth, async (request: AuthenticatedRequest, response) => {
  const existing = await prisma.notification.findFirst({
    where: { id: String(request.params.notificationId), userId: request.userId },
  })
  if (!existing) {
    response.status(404).json({ error: 'Notification not found' })
    return
  }
  const notification = await prisma.notification.update({
    where: { id: existing.id },
    data: { readAt: existing.readAt || new Date() },
  })
  response.json({ notification })
})

app.get('/api/scheduled-jobs', requireAuth, async (request: AuthenticatedRequest, response) => {
  const jobs = await prisma.scheduledJob.findMany({
    where: { userId: request.userId },
    orderBy: { scheduledAt: 'asc' },
  })
  response.json({ jobs })
})

app.get('/api/account/export', requireAuth, async (request: AuthenticatedRequest, response) => {
  const user = await prisma.user.findUnique({
    where: { id: request.userId },
    include: {
      styleProfile: true,
      wardrobeItems: { include: { images: true } },
      outfitPlans: { include: { items: { include: { item: true } }, occasion: true } },
      inspirationBoards: { include: { images: true } },
      chatSessions: { include: { messages: true } },
      preferenceSignals: true,
      purchaseWishlist: true,
      notificationPreference: true,
      notifications: true,
      scheduledJobs: true,
    },
  })
  if (!user) {
    response.status(404).json({ error: 'Account not found' })
    return
  }
  const { passwordHash, ...exportedUser } = user
  response.setHeader('Content-Type', 'application/json')
  response.setHeader('Content-Disposition', 'attachment; filename="vestra-account-export.json"')
  response.json({
    exportedAt: new Date().toISOString(),
    application: 'Vestra.ai',
    user: exportedUser,
  })
})

app.delete('/api/account', requireAuth, async (request: AuthenticatedRequest, response) => {
  const existing = await prisma.user.findUnique({ where: { id: request.userId } })
  if (!existing) {
    response.status(404).json({ error: 'Account not found' })
    return
  }
  await prisma.user.delete({ where: { id: existing.id } })
  response.status(204).send()
})

app.post('/api/chat', requireAuth, async (request: AuthenticatedRequest, response) => {
  const chatSchema = z.object({
    message: z.string().trim().min(1).max(4000),
    sessionId: z.string().optional(),
  })
  const parsed = chatSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Please provide a valid chat message' })
    return
  }

  let session
  if (parsed.data.sessionId) {
    session = await prisma.chatSession.findFirst({
      where: { id: parsed.data.sessionId, userId: request.userId },
    })
  }
  if (!session) {
    session = await prisma.chatSession.create({
      data: { userId: request.userId!, title: parsed.data.message.slice(0, 60) },
    })
  }

  const [wardrobe, profile, outfits] = await Promise.all([
    prisma.wardrobeItem.findMany({
      where: { userId: request.userId },
      select: { name: true, category: true, color: true, status: true },
    }),
    prisma.styleProfile.findUnique({ where: { userId: request.userId } }),
    prisma.outfitPlan.findMany({
      where: { userId: request.userId },
      orderBy: { planDate: 'desc' },
      take: 14,
      select: { planDate: true, status: true, mood: true },
    }),
  ])

  await prisma.chatMessage.create({
    data: { sessionId: session.id, role: 'user', content: parsed.data.message },
  })

  try {
    const text = await generateGeminiResponse(parsed.data.message, {
      wardrobe,
      profile,
      outfits,
    })
    await prisma.chatMessage.create({
      data: { sessionId: session.id, role: 'assistant', content: text },
    })
    await prisma.chatSession.update({
      where: { id: session.id },
      data: { updatedAt: new Date() },
    })
    response.json({ sessionId: session.id, message: text })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The style assistant is unavailable'
    response.status(502).json({ error: 'Gemini is unavailable', detail: message })
  }
})

app.get('/api/chat/sessions', requireAuth, async (request: AuthenticatedRequest, response) => {
  const sessions = await prisma.chatSession.findMany({
    where: { userId: request.userId },
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
    },
    orderBy: { updatedAt: 'desc' },
  })
  response.json({ sessions })
})

app.post('/api/preferences/signals', requireAuth, async (request: AuthenticatedRequest, response) => {
  const signalSchema = z.object({
    itemId: z.string().optional().nullable(),
    signalType: z.enum(['liked', 'disliked', 'rejected', 'accepted']),
    value: z.string().trim().min(1).max(200),
    source: z.enum(['chat', 'outfit', 'inspiration']).default('outfit'),
  })
  const parsed = signalSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid preference signal' })
    return
  }

  const signal = await prisma.preferenceSignal.create({
    data: { userId: request.userId!, ...parsed.data },
  })
  response.status(201).json({ signal })
})

app.get('/api/recommendations/purchases', requireAuth, async (request: AuthenticatedRequest, response) => {
  const [wardrobe, profile] = await Promise.all([
    prisma.wardrobeItem.findMany({
      where: { userId: request.userId, status: 'available' },
    }),
    prisma.styleProfile.findUnique({ where: { userId: request.userId } }),
  ])

  const categories = new Set(wardrobe.map((item) => item.category.toLowerCase()))
  const recommendations: Array<{ name: string; category: string; reason: string }> = []
  if (!categories.has('tops') && !categories.has('top') && !categories.has('shirts')) {
    recommendations.push({
      name: 'Versatile neutral top',
      category: 'tops',
      reason: 'You do not currently have an available top in the wardrobe.',
    })
  }
  if (!categories.has('bottoms') && !categories.has('trousers') && !categories.has('pants') && !categories.has('jeans')) {
    recommendations.push({
      name: 'Versatile neutral bottom',
      category: 'bottoms',
      reason: 'You do not currently have an available bottom in the wardrobe.',
    })
  }
  if (!categories.has('outerwear') && profile?.climate?.toLowerCase().includes('cold')) {
    recommendations.push({
      name: 'Practical warm outerwear',
      category: 'outerwear',
      reason: 'It may fill a wardrobe gap for your stated cold climate.',
    })
  }

  response.json({ recommendations })
})

app.get('/api/purchase-wishlist', requireAuth, async (request: AuthenticatedRequest, response) => {
  const items = await prisma.purchaseWishlist.findMany({
    where: { userId: request.userId },
    orderBy: { updatedAt: 'desc' },
  })
  response.json({ items })
})

app.post('/api/purchase-wishlist', requireAuth, async (request: AuthenticatedRequest, response) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(150),
    category: z.string().trim().min(1).max(100),
    reason: z.string().trim().min(1).max(1000),
    budget: z.string().trim().max(100).optional().nullable(),
  })
  const parsed = schema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid wishlist item' })
    return
  }
  const item = await prisma.purchaseWishlist.create({
    data: { userId: request.userId!, ...parsed.data },
  })
  response.status(201).json({ item })
})

app.get('/api/wardrobe', requireAuth, async (request: AuthenticatedRequest, response) => {
  const items = await prisma.wardrobeItem.findMany({
    where: { userId: request.userId },
    orderBy: { updatedAt: 'desc' },
  })
  response.json({ items })
})

app.post('/api/wardrobe', requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = wardrobeSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid wardrobe item details' })
    return
  }

  const item = await prisma.wardrobeItem.create({
    data: {
      userId: request.userId!,
      ...parsed.data,
      purchaseDate: parsed.data.purchaseDate ? new Date(parsed.data.purchaseDate) : null,
    },
  })
  response.status(201).json({ item })
})

app.put('/api/wardrobe/:itemId', requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = wardrobeSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid wardrobe item details' })
    return
  }

  const existing = await prisma.wardrobeItem.findFirst({
    where: { id: String(request.params.itemId), userId: request.userId },
  })
  if (!existing) {
    response.status(404).json({ error: 'Wardrobe item not found' })
    return
  }

  const item = await prisma.wardrobeItem.update({
    where: { id: existing.id },
    data: {
      ...parsed.data,
      purchaseDate: parsed.data.purchaseDate ? new Date(parsed.data.purchaseDate) : null,
    },
  })
  response.json({ item })
})

app.delete('/api/wardrobe/:itemId', requireAuth, async (request: AuthenticatedRequest, response) => {
  const existing = await prisma.wardrobeItem.findFirst({
    where: { id: String(request.params.itemId), userId: request.userId },
  })
  if (!existing) {
    response.status(404).json({ error: 'Wardrobe item not found' })
    return
  }

  await prisma.wardrobeItem.delete({ where: { id: existing.id } })
  response.status(204).send()
})

app.post('/api/outfits/generate', requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = generateSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid weekly-plan details' })
    return
  }

  const available = await prisma.wardrobeItem.findMany({
    where: { userId: request.userId, status: 'available', condition: { not: 'damaged' } },
  })

  const categories = ['tops', 'top', 'shirts', 'shirt', 'blouses', 'sweaters']
  const bottomCategories = ['bottoms', 'bottom', 'trousers', 'pants', 'jeans', 'skirts', 'shorts']
  const footwearCategories = ['footwear', 'shoes', 'sneakers', 'heels', 'sandals', 'boots']
  const categoryMatches = (item: typeof available[number], names: string[]) =>
    names.includes(item.category.toLowerCase())

  const tops = available.filter((item) => categoryMatches(item, categories))
  const bottoms = available.filter((item) => categoryMatches(item, bottomCategories))
  const footwear = available.filter((item) => categoryMatches(item, footwearCategories))

  if (!tops.length || !bottoms.length) {
    response.status(422).json({
      error: 'Add at least one available top and one available bottom before generating outfits.',
    })
    return
  }

  let occasion = parsed.data.occasion?.trim()
  if (occasion) {
    await prisma.occasion.upsert({
      where: { name: occasion },
      update: {},
      create: { name: occasion },
    })
  }

  const start = new Date(`${parsed.data.startDate}T12:00:00.000Z`)
  const plans = []

  for (let index = 0; index < parsed.data.days; index += 1) {
    const planDate = new Date(start)
    planDate.setUTCDate(start.getUTCDate() + index)
    const top = tops[index % tops.length]!
    const bottom = bottoms[index % bottoms.length]!
    const shoe = footwear.length ? footwear[index % footwear.length] : null
    const occasionRecord = occasion
      ? await prisma.occasion.findUnique({ where: { name: occasion } })
      : null

    const plan = await prisma.outfitPlan.upsert({
      where: {
        userId_planDate: { userId: request.userId!, planDate },
      },
      update: {
        mood: parsed.data.mood || null,
        occasionId: occasionRecord?.id || null,
        status: 'suggested',
        explanation: `This ${top.color || ''} ${top.name} pairs with ${bottom.color || ''} ${bottom.name}${shoe ? ` and ${shoe.name}` : ''}.`,
      },
      create: {
        userId: request.userId!,
        planDate,
        mood: parsed.data.mood || null,
        occasionId: occasionRecord?.id || null,
        explanation: `This ${top.color || ''} ${top.name} pairs with ${bottom.color || ''} ${bottom.name}${shoe ? ` and ${shoe.name}` : ''}.`,
      },
    })

    await prisma.outfitItem.deleteMany({ where: { planId: plan.id } })
    const outfitItems = [top, bottom, ...(shoe ? [shoe] : [])]
    await prisma.outfitItem.createMany({
      data: outfitItems.map((item, position) => ({
        planId: plan.id,
        itemId: item.id,
        position,
      })),
    })

    plans.push(await prisma.outfitPlan.findUnique({
      where: { id: plan.id },
      include: { items: { include: { item: true }, orderBy: { position: 'asc' } }, occasion: true },
    }))
  }

  response.json({ plans })
})

app.get('/api/outfits', requireAuth, async (request: AuthenticatedRequest, response) => {
  const plans = await prisma.outfitPlan.findMany({
    where: { userId: request.userId },
    include: {
      items: { include: { item: true }, orderBy: { position: 'asc' } },
      occasion: true,
    },
    orderBy: { planDate: 'asc' },
  })
  response.json({ plans })
})

app.patch('/api/outfits/:planId', requireAuth, async (request: AuthenticatedRequest, response) => {
  const actionSchema = z.object({
    status: z.enum(['suggested', 'accepted', 'rejected', 'rescheduled']).optional(),
    mood: z.string().trim().max(100).optional().nullable(),
    planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  const parsed = actionSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid outfit action' })
    return
  }

  const existing = await prisma.outfitPlan.findFirst({
    where: { id: String(request.params.planId), userId: request.userId },
  })
  if (!existing) {
    response.status(404).json({ error: 'Outfit plan not found' })
    return
  }

  const plan = await prisma.outfitPlan.update({
    where: { id: existing.id },
    data: {
      status: parsed.data.status ?? existing.status,
      mood: parsed.data.mood === undefined ? existing.mood : parsed.data.mood,
      planDate: parsed.data.planDate
        ? new Date(`${parsed.data.planDate}T12:00:00.000Z`)
        : existing.planDate,
    },
    include: { items: { include: { item: true } }, occasion: true },
  })
  if (parsed.data.status === 'accepted' || parsed.data.status === 'rejected') {
    await prisma.preferenceSignal.create({
      data: {
        userId: request.userId!,
        signalType: parsed.data.status,
        value: parsed.data.status === 'accepted' ? 'outfit accepted' : 'outfit rejected',
        source: 'outfit',
      },
    })
  }
  response.json({ plan })
})

async function processDueNotifications(): Promise<void> {
  const dueJobs = await prisma.scheduledJob.findMany({
    where: {
      status: 'pending',
      scheduledAt: { lte: new Date() },
    },
    include: { user: { include: { notificationPreference: true } } },
  })

  for (const job of dueJobs) {
    try {
      const preference = job.user.notificationPreference
      if (!preference?.enabled) {
        await prisma.scheduledJob.update({
          where: { id: job.id },
          data: { status: 'cancelled' },
        })
        continue
      }

      await prisma.notification.create({
        data: {
          userId: job.userId,
          kind: job.kind,
          title: job.kind === 'daily-outfit' ? 'Your outfit reminder' : 'Your weekly style plan',
          body: job.kind === 'daily-outfit'
            ? 'Review today’s outfit and adjust it for your mood or occasion.'
            : 'Your wardrobe is ready for a new seven-day planning session.',
        },
      })
      await prisma.scheduledJob.update({
        where: { id: job.id },
        data: { status: 'sent' },
      })

      if (job.kind === 'daily-outfit') {
        await prisma.scheduledJob.create({
          data: {
            userId: job.userId,
            kind: 'daily-outfit',
            scheduledAt: nextTimeOfDay(preference.dailyTime),
          },
        }).catch(() => undefined)
      } else {
        await prisma.scheduledJob.create({
          data: {
            userId: job.userId,
            kind: 'weekly-plan',
            scheduledAt: nextTimeOfDay(preference.weeklyTime, preference.weeklyDay),
          },
        }).catch(() => undefined)
      }
    } catch (error) {
      await prisma.scheduledJob.update({
        where: { id: job.id },
        data: {
          status: 'failed',
          lastError: error instanceof Error ? error.message : 'Scheduled notification failed',
        },
      })
    }
  }
}

const port = Number(process.env.PORT || 3000)

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`Vestra.ai API listening on http://localhost:${port}`)
    void processDueNotifications()
    setInterval(() => {
      void processDueNotifications()
    }, 60 * 1000)
  })
}
