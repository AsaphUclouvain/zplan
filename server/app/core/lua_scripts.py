CLAIM_LUA: str = """
local due = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[1], 'LIMIT', 0, tonumber(ARGV[2]))
for i, member in ipairs(due) do
  redis.call('ZREM', KEYS[1], member)
  redis.call('ZADD', KEYS[2], ARGV[3], member)
end
return due
"""

REQUEUE_LUA: str = """
redis.call('ZREM', KEYS[2], ARGV[1])
redis.call('ZADD', KEYS[1], ARGV[2], ARGV[1])
return 1
"""

CLEAR_LUA: str = """
redis.call('ZREM', KEYS[1], ARGV[1])
redis.call('ZREM', KEYS[2], ARGV[1])
return 1
"""

# mybe you should skip those brackets
LUA_REFRESH_SCRIPT: str = """
local active_data = redis.call('HGETALL', KEYS[1])
if #active_data > 0 then
    local data = {}
    for i = 1, #active_data, 2 do
        data[active_data[i]] = active_data[i+1]
    end
    redis.call('DEL', KEYS[1])
    redis.call('HSET', KEYS[2], 'user_id', data['user_id'], 'family_id', data['family_id'], 'used_at', ARGV[2], 'child_id', ARGV[1])
    redis.call('EXPIRE', KEYS[2], ARGV[3])
    redis.call('HSET', KEYS[3], 'user_id', data['user_id'], 'family_id', data['family_id'])
    redis.call('EXPIRE', KEYS[3], ARGV[4])
end
return active_data
"""
