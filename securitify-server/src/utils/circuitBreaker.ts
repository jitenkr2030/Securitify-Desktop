import { logger } from './logger.js';

// Circuit breaker states
export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN',
}

// Circuit breaker configuration
export interface CircuitBreakerConfig {
  timeout: number; // Time to wait before trying again (ms)
  errorThresholdPercentage: number; // Error rate to open circuit
  resetTimeout: number; // Time to reset after open (ms)
  volumeThreshold: number; // Minimum volume before evaluating
  percentile: number; // Percentile for latency check
}

// Circuit breaker events
export interface CircuitBreakerEvents {
  stateChange: (from: CircuitState, to: CircuitState) => void;
  success: (duration: number) => void;
  failure: (error: Error, duration: number) => void;
  reject: (error: Error) => void;
  timeout: (error: Error) => void;
}

// Default configuration
const defaultConfig: CircuitBreakerConfig = {
  timeout: 10000, // 10 seconds
  errorThresholdPercentage: 50, // 50% error rate
  resetTimeout: 30000, // 30 seconds
  volumeThreshold: 10, // 10 requests minimum
  percentile: 95, // 95th percentile
};

export class CircuitBreaker {
  private state: CircuitState;
  private config: CircuitBreakerConfig;
  private failureCount: number;
  private successCount: number;
  private lastStateChange: number;
  private lastSuccess: number;
  private requestTimestamps: number[];
  private events: CircuitBreakerEvents;
  private name: string;

  constructor(
    name: string,
    config?: Partial<CircuitBreakerConfig>,
    events?: Partial<CircuitBreakerEvents>
  ) {
    this.name = name;
    this.config = { ...defaultConfig, ...config };
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastStateChange = Date.now();
    this.lastSuccess = Date.now();
    this.requestTimestamps = [];
    this.events = {
      stateChange: () => {},
      success: () => {},
      failure: () => {},
      reject: () => {},
      timeout: () => {},
      ...events,
    };
  }

  getState(): CircuitState {
    return this.state;
  }

  getName(): string {
    return this.name;
  }

  // Execute a function with circuit breaker protection
  async execute<T>(
    fn: () => Promise<T>,
    fallback?: (error: Error) => Promise<T>
  ): Promise<T> {
    const startTime = Date.now();
    const duration = () => Date.now() - startTime;

    // Check if circuit is open
    if (this.state === CircuitState.OPEN) {
      const timeSinceOpen = Date.now() - this.lastStateChange;
      
      if (timeSinceOpen >= this.config.resetTimeout) {
        this.transitionTo(CircuitState.HALF_OPEN);
      } else {
        const error = new Error(`Circuit breaker ${this.name} is OPEN`);
        this.events.reject(error);
        
        if (fallback) {
          return fallback(error);
        }
        
        throw error;
      }
    }

    // Record request timestamp for volume calculation
    this.recordTimestamp(startTime);

    try {
      const result = await this.executeWithTimeout(fn);
      
      this.successCount++;
      this.lastSuccess = Date.now();
      this.events.success(duration());
      
      // In HALF_OPEN, one success closes the circuit
      if (this.state === CircuitState.HALF_OPEN) {
        this.transitionTo(CircuitState.CLOSED);
      }
      
      return result;
    } catch (error) {
      this.failureCount++;
      this.events.failure(error as Error, duration());
      
      // Check if we should open the circuit
      if (this.shouldOpen()) {
        this.transitionTo(CircuitState.OPEN);
      }
      
      // In HALF_OPEN, any failure opens the circuit
      if (this.state === CircuitState.HALF_OPEN) {
        this.transitionTo(CircuitState.OPEN);
      }
      
      if (fallback) {
        return fallback(error as Error);
      }
      
      throw error;
    }
  }

  private async executeWithTimeout<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        const error = new Error(`Timeout in circuit breaker ${this.name}`);
        this.events.timeout(error);
        reject(error);
      }, this.config.timeout);

      fn()
        .then(resolve)
        .catch(reject)
        .finally(() => {
          clearTimeout(timeoutId);
        });
    });
  }

  private shouldOpen(): boolean {
    // Need minimum volume before evaluating
    if (this.requestTimestamps.length < this.config.volumeThreshold) {
      return false;
    }

    // Calculate error rate
    const total = this.successCount + this.failureCount;
    const errorRate = (this.failureCount / total) * 100;
    
    return errorRate >= this.config.errorThresholdPercentage;
  }

  private transitionTo(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;
    this.lastStateChange = Date.now();
    
    logger.info('Circuit breaker state change', {
      breaker: this.name,
      from: oldState,
      to: newState,
    });
    
    this.events.stateChange(oldState, newState);

    // Reset counters when closing
    if (newState === CircuitState.CLOSED) {
      this.failureCount = 0;
      this.successCount = 0;
      this.requestTimestamps = [];
    }
  }

  private recordTimestamp(timestamp: number): void {
    const windowStart = timestamp - this.config.resetTimeout;
    
    // Remove old timestamps
    this.requestTimestamps = this.requestTimestamps.filter(
      (t) => t > windowStart
    );
    
    this.requestTimestamps.push(timestamp);
  }

  // Get statistics
  getStats(): {
    state: CircuitState;
    successCount: number;
    failureCount: number;
    errorRate: number;
    lastStateChange: number;
    lastSuccess: number;
  } {
    const total = this.successCount + this.failureCount;
    const errorRate = total > 0 ? (this.failureCount / total) * 100 : 0;

    return {
      state: this.state,
      successCount: this.successCount,
      failureCount: this.failureCount,
      errorRate: Math.round(errorRate * 100) / 100,
      lastStateChange: this.lastStateChange,
      lastSuccess: this.lastSuccess,
    };
  }

  // Reset the circuit breaker
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastStateChange = Date.now();
    this.requestTimestamps = [];
    
    logger.info('Circuit breaker reset', { breaker: this.name });
  }

  // Force open the circuit
  forceOpen(): void {
    this.transitionTo(CircuitState.OPEN);
  }

  // Force close the circuit
  forceClose(): void {
    this.transitionTo(CircuitState.CLOSED);
  }
}

// Circuit breaker registry for managing multiple breakers
export class CircuitBreakerRegistry {
  private breakers: Map<string, CircuitBreaker> = new Map();
  private defaultConfig: Partial<CircuitBreakerConfig>;
  private defaultEvents: Partial<CircuitBreakerEvents>;

  constructor(
    defaultConfig?: Partial<CircuitBreakerConfig>,
    defaultEvents?: Partial<CircuitBreakerEvents>
  ) {
    this.defaultConfig = defaultConfig || {};
    this.defaultEvents = defaultEvents || {};
  }

  get(name: string): CircuitBreaker {
    let breaker = this.breakers.get(name);
    
    if (!breaker) {
      breaker = new CircuitBreaker(
        name,
        this.defaultConfig,
        this.defaultEvents
      );
      this.breakers.set(name, breaker);
    }
    
    return breaker;
  }

  register(name: string, breaker: CircuitBreaker): void {
    this.breakers.set(name, breaker);
  }

  remove(name: string): void {
    this.breakers.delete(name);
  }

  getAllStats(): Record<string, ReturnType<CircuitBreaker['getStats']>> {
    const stats: Record<string, ReturnType<CircuitBreaker['getStats']>> = {};
    
    this.breakers.forEach((breaker, name) => {
      stats[name] = breaker.getStats();
    });
    
    return stats;
  }

  resetAll(): void {
    this.breakers.forEach((breaker) => breaker.reset());
  }

  shutdown(): void {
    this.resetAll();
    this.breakers.clear();
  }
}

// Singleton registry instance
export const breakerRegistry = new CircuitBreakerRegistry(
  { timeout: 10000, errorThresholdPercentage: 50 },
  {
    stateChange: (from, to) => {
      logger.debug('Circuit breaker state change', { from, to });
    },
    failure: (error) => {
      logger.warn('Circuit breaker failure', { error: error.message });
    },
    reject: (error) => {
      logger.warn('Circuit breaker rejected', { error: error.message });
    },
  }
);

// Pre-configured circuit breakers for common services
export const breakers = {
  database: breakerRegistry.get('database'),
  externalAPI: breakerRegistry.get('external-api'),
  cache: breakerRegistry.get('cache'),
};

export default {
  CircuitBreaker,
  CircuitBreakerRegistry,
  breakerRegistry,
  breakers,
  CircuitState,
};
