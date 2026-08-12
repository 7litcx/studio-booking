interface CacheItem<T> {
  value: T
  expiry: number
}

/**
 * Enterprise Cache Service with Redis and Automatic High-Performance In-Memory Fallback.
 * Safely handles server vs browser client contexts to prevent bundling node internal modules (net/tls).
 */
export class CacheService {
  private redis: any = null
  private memoryCache: Map<string, CacheItem<any>> = new Map()
  private isRedisConnected: boolean = false

  constructor() {
    // Only attempt Redis connection on Node.js Server context
    if (typeof window === 'undefined') {
      const redisUrl = process.env.REDIS_URL || process.env.KV_URL
      if (redisUrl) {
        try {
          // This module is currently imported by client-side code. Keep the
          // Node-only dependency lazy until repositories are server-only.
          const Redis = eval('require')('ioredis')
          this.redis = new Redis(redisUrl, {
            maxRetriesPerRequest: 1,
            connectTimeout: 2000,
            lazyConnect: true
          })

          this.redis.connect().then(() => {
            this.isRedisConnected = true
            console.log('[CacheService] Connected to Redis successfully')
          }).catch((error: Error) => {
            console.warn('[CacheService] Redis connection failed, using in-memory cache fallback:', error.message)
            this.isRedisConnected = false
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          console.warn('[CacheService] Could not initialize Redis client, using in-memory cache fallback:', message)
        }
      }
    }
  }

  async get<T>(key: string): Promise<T | null> {
    // 1. Try Redis if connected on server
    if (this.isRedisConnected && this.redis) {
      try {
        const cached = await this.redis.get(key)
        if (cached) {
          return JSON.parse(cached) as T
        }
      } catch (err) {
        console.warn(`[CacheService] Redis GET error for key "${key}", checking memory fallback`)
      }
    }

    // 2. Memory Fallback
    const memoryItem = this.memoryCache.get(key)
    if (memoryItem) {
      if (Date.now() > memoryItem.expiry) {
        this.memoryCache.delete(key)
        return null
      }
      return memoryItem.value as T
    }

    return null
  }

  async set<T>(key: string, value: T, ttlSeconds: number = 300): Promise<void> {
    // 1. Redis on server
    if (this.isRedisConnected && this.redis) {
      try {
        await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds)
      } catch (err) {
        console.warn(`[CacheService] Redis SET error for key "${key}"`)
      }
    }

    // 2. Memory Fallback
    const expiry = Date.now() + ttlSeconds * 1000
    this.memoryCache.set(key, { value, expiry })
  }

  async del(key: string): Promise<void> {
    if (this.isRedisConnected && this.redis) {
      try {
        await this.redis.del(key)
      } catch (err) {}
    }
    this.memoryCache.delete(key)
  }

  async flushByPattern(patternPrefix: string): Promise<void> {
    for (const key of this.memoryCache.keys()) {
      if (key.startsWith(patternPrefix)) {
        this.memoryCache.delete(key)
      }
    }

    if (this.isRedisConnected && this.redis) {
      try {
        const keys = await this.redis.keys(`${patternPrefix}*`)
        if (keys.length > 0) {
          await this.redis.del(...keys)
        }
      } catch (err) {}
    }
  }
}

export const globalCacheService = new CacheService()
