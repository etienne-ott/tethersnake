function fill_circle(ctx, x, y, radius, fill_style) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = fill_style
    ctx.fill()
    ctx.closePath()
}

function stroke_circle(ctx, x, y, radius, stroke_style) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.strokeStyle = stroke_style
    ctx.stroke()
    ctx.closePath()
}

var Snake = function() {
    this.speed = 360.0 // px per s
    this.mass = 0.001 // really more of force constant
    this.x = 200 // head pos y
    this.y = 30  // head pos x
    this.positions = []
    this.vx = this.speed * 0.5
    this.vy = this.speed * 0.5
    this.radius = 10
    this.length = 100
}

Snake.prototype.update = function(mouse, dt, collectibles) {
    this.update_position(mouse, dt)
    this.check_collectible_collision(collectibles)
}

Snake.prototype.update_position = function(mouse, dt) {
    // leap-frog kick-drift-kick form for symplectic integration
    // v_half = v_i + 0.5 * a_i * dt
    // x_i+1 = x_i + v_half * dt
    // v_i+1 = v_half + 0.5 * a_i+1 * dt
    //
    // force is constant in strength, but points to pointer
    // velocity is rescaled to constant speed (does this break integration? idk)

    // a_i
    let dx = mouse.x - this.x
    let dy = mouse.y - this.y
    let l = Math.max(0.0001, Math.sqrt(dx*dx+dy*dy))
    let ax = dx / (l * this.mass)
    let ay = dy / (l * this.mass)
    // v_half
    let v_half_x = this.vx + 0.5 * ax * dt
    let v_half_y = this.vy + 0.5 * ay * dt
    l = Math.sqrt(v_half_x * v_half_x + v_half_y * v_half_y)
    let c = dt * this.speed / l
    // x_i+1
    this.x += v_half_x * c
    this.y += v_half_y * c
    // a_i+1
    dx = mouse.x - this.x
    dy = mouse.y - this.y
    l = Math.max(0.0001, Math.sqrt(dx*dx+dy*dy))
    ax = dx / (l * this.mass)
    ay = dy / (l * this.mass)
    // v_i+1
    this.vx = v_half_x + 0.5 * ax * dt
    this.vy = v_half_y + 0.5 * ay * dt
    l = Math.sqrt(this.vx * this.vx + this.vy * this.vy)
    this.vx *= this.speed / l
    this.vy *= this.speed / l

    // record last 100 positions
    this.positions.unshift([this.x, this.y])
    if (this.positions.length > this.length) {
        this.positions.pop()
    }
}

Snake.prototype.check_collectible_collision = function(collectibles) {
    for(let i = 0; i < collectibles.active_collectibles.length; i += 1) {
        const c = collectibles.active_collectibles[i]
        const r = Math.sqrt((c[0] - this.x) * (c[0] - this.x) + (c[1] - this.y) * (c[1] - this.y))
        if(r < collectibles.radius + this.radius) {
            collectibles.handle_collection(i)
            this.length += 10
        }
    }
}

Snake.prototype.draw = function(ctx, bounds) {
    const x = Math.max(0, Math.min(ctx.canvas.width, this.x))
    const y = Math.max(0, Math.min(ctx.canvas.height, this.y))

    // draw body
    for(let i = 0; i < this.positions.length; i+=3) {
        fill_circle(ctx, this.positions[i][0], this.positions[i][1], this.radius * 0.75, "#da3535")
    }

    if (x > 0 && x < ctx.canvas.width && y > 0 && y < ctx.canvas.height) {
        // draw only head
        fill_circle(ctx, this.x, this.y, this.radius, "red")
    } else {
        // draw both head and indicator, but the former may be outside canvas
        fill_circle(ctx, this.x, this.y, this.radius, "red")
        fill_circle(ctx, x, y, this.radius * 0.65, "#ff7637")
    }
}

var Pointer = function(canvas) {
    this.radius = 7
    this.x = canvas.width * 0.5
    this.y = canvas.height * 0.5
}

Pointer.prototype.mouse_move = function(event, canvas, bounds) {
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const clamped = bounds.clamp(x, y)
    this.x = clamped[0]
    this.y = clamped[1]
}

Pointer.prototype.draw = function(ctx, bounds) {
    const clamped = bounds.clamp(this.x, this.y)
    fill_circle(ctx, clamped[0], clamped[1], this.radius, "blue")
}

var BoundingArea = function(canvas) {
    this.radius = 150
    this.x = canvas.width / 2
    this.y = canvas.height / 2
}

BoundingArea.prototype.draw = function(ctx) {
    stroke_circle(ctx, this.x, this.y, this.radius, "black")
}

BoundingArea.prototype.clamp = function(x, y) {
    let vec = [x - this.x, y - this.y]
    let l = Math.sqrt(vec[0] * vec[0] + vec[1] * vec[1])
    if (l > this.radius) {
        return [this.x + vec[0] * this.radius / l, this.y + vec[1] * this.radius / l]
    }
    return [x, y]
}

var CollectiblesController = function(canvas) {
    this.active_collectibles = []
    this.active_at_a_time = 2
    this.radius = 5

    // init collectibles
    this.create_collectibles(canvas)
}

CollectiblesController.prototype.update = function(canvas) {
    this.create_collectibles(canvas) // safe to call in every update
}

CollectiblesController.prototype.create_collectibles = function(canvas) {
    while(this.active_collectibles.length < this.active_at_a_time) {
        const x = Math.min(0.9, Math.max(0.1, Math.random())) * canvas.width
        const y = Math.min(0.9, Math.max(0.1, Math.random())) * canvas.height
        this.active_collectibles.push([x, y])
    }
}

CollectiblesController.prototype.handle_collection = function(idx) {
    this.active_collectibles.splice(idx, 1)
}

CollectiblesController.prototype.draw = function(ctx) {
    for(let i = 0; i < this.active_collectibles.length; i+=1) {
        fill_circle(
            ctx,
            this.active_collectibles[i][0],
            this.active_collectibles[i][1],
            this.radius,
            "#d8d800"
        )
    }
}

var SwingbyGameState = function() {
    this.canvas = document.getElementById("tsn-canvas")
    this.ctx = this.canvas.getContext("2d")
    this.mouse = new Pointer(this.canvas)
    this.snake = new Snake()
    this.bounds = new BoundingArea(this.canvas)
    this.collectibles = new CollectiblesController(this.canvas)
    this.last_ts = performance.now()
    this.start_ts = performance.now()
    this.game_state = "init"
}

SwingbyGameState.prototype.init = function() {
    document.addEventListener("mousemove", function(e) {
        this.mouse.mouse_move(e, this.canvas, this.bounds)
    }.bind(this))

    // start update and draw loops separately
    this.update(this.last_ts)
    this.draw()

    this.game_state = "running"
}

SwingbyGameState.prototype.update = function(new_ts) {
    if(this.game_state == "ended") {
        return
    }

    let dt = (new_ts - this.last_ts) * 0.001
    this.snake.update(this.mouse, dt, this.collectibles)
    this.collectibles.update(this.canvas)
    this.last_ts = new_ts
    if (this.update_timer()) {
        this.close()
    }
    requestAnimationFrame((ts) => this.update(ts))
}

SwingbyGameState.prototype.close = function() {
    this.game_state = "ended"
    document.getElementById("tsn-end-screen-score").innerText = this.snake.length
    document.getElementById("tsn-canvas").classList.add("tsn-hidden")
    document.getElementById("tsn-hud").classList.add("tsn-hidden")
    document.getElementById("tsn-end-screen").classList.remove("tsn-hidden")
}

SwingbyGameState.prototype.draw = function() {
    if(this.game_state == "ended") {
        return
    }

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

    this.bounds.draw(this.ctx)
    this.collectibles.draw(this.ctx)
    this.mouse.draw(this.ctx, this.bounds)
    this.snake.draw(this.ctx, this.bounds)

    requestAnimationFrame(() => this.draw())
}

SwingbyGameState.prototype.update_timer = function() {
    let seconds_passed = Math.floor((performance.now() - this.start_ts) * 0.001)
    let remaining = 10 - seconds_passed
    let as_str = Math.floor(remaining / 60) + ":" + (remaining % 60)
    document.getElementById("tsn-timer").innerText = as_str
    return remaining <= 0
}

// this is some janky menu implementation, but it works
document.getElementById("tsn-start-game").onclick = function(event) {
    event.preventDefault()
    document.getElementById("tsn-start-game").classList.add("tsn-disabled")
    document.getElementById("tsn-how-to-play").classList.add("tsn-disabled")
    document.getElementById("tsn-highscore").classList.add("tsn-disabled")
    document.getElementById("tsn-time-pressure").classList.remove("tsn-disabled")
    document.getElementById("tsn-back").classList.remove("tsn-disabled")
}

document.getElementById("tsn-back").onclick = function(event) {
    event.preventDefault()
    document.getElementById("tsn-start-game").classList.remove("tsn-disabled")
    document.getElementById("tsn-how-to-play").classList.remove("tsn-disabled")
    document.getElementById("tsn-highscore").classList.remove("tsn-disabled")
    document.getElementById("tsn-time-pressure").classList.add("tsn-disabled")
    document.getElementById("tsn-back").classList.add("tsn-disabled")
}

document.getElementById("tsn-time-pressure").onclick = function(event) {
    event.preventDefault()
    document.getElementById("tsn-menu").classList.add("tsn-hidden")
    document.getElementById("tsn-hud").classList.remove("tsn-hidden")
    document.getElementById("tsn-canvas").classList.remove("tsn-hidden")
    var swingby_gamestate = new SwingbyGameState()
    swingby_gamestate.init()
}

document.getElementById("tsn-end-screen-to-menu").onclick = function(event) {
    event.preventDefault()
    document.getElementById("tsn-end-screen").classList.add("tsn-hidden")
    document.getElementById("tsn-menu").classList.remove("tsn-hidden")

    document.getElementById("tsn-start-game").classList.remove("tsn-disabled")
    document.getElementById("tsn-how-to-play").classList.remove("tsn-disabled")
    document.getElementById("tsn-highscore").classList.remove("tsn-disabled")
    document.getElementById("tsn-time-pressure").classList.add("tsn-disabled")
    document.getElementById("tsn-back").classList.add("tsn-disabled")
}