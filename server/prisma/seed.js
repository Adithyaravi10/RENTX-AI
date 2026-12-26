import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { VEHICLE_CATALOG, BENGALURU_LOCATIONS, buildVehicleCreateData } from '../src/data/vehicleCatalog.js';

const prisma = new PrismaClient();

const CHARGING_STATIONS = [
  { name: 'ChargeZone Koramangala', lat: 12.9352, lng: 77.6245, slots: 8, available: 5, price: 12 },
  { name: 'Tata Power EV Hub Indiranagar', lat: 12.9784, lng: 77.6408, slots: 12, available: 8, price: 14 },
  { name: 'Ather Grid HSR Layout', lat: 12.9116, lng: 77.6389, slots: 6, available: 3, price: 10 },
  { name: 'BPCL EV Station Whitefield', lat: 12.9698, lng: 77.75, slots: 10, available: 7, price: 13 },
  { name: 'Jio-bp Pulse MG Road', lat: 12.975, lng: 77.6063, slots: 15, available: 10, price: 11 },
];

async function ensureUsers() {
  const hashedPassword = await bcrypt.hash('password123', 12);
  const created = [];

  async function ensureUser(email, data) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return existing;
    const user = await prisma.user.create({
      data: { ...data, email, password: hashedPassword },
    });
    created.push(email);
    return user;
  }

  const admin = await ensureUser('admin@rentx.ai', {
    name: 'Admin User',
    role: 'ADMIN',
    phone: '+919876543210',
    walletBalance: 10000,
    ecoScore: 500,
    aadhaarVerified: true,
  });

  const fleetManager = await ensureUser('fleet@rentx.ai', {
    name: 'Fleet Manager',
    role: 'FLEET_MANAGER',
    phone: '+919876543211',
    walletBalance: 5000,
  });

  const users = [];
  for (let i = 1; i <= 10; i++) {
    const user = await ensureUser(`user${i}@rentx.ai`, {
      name: `User ${i}`,
      phone: `+9198765432${String(i).padStart(2, '0')}`,
      walletBalance: Math.floor(Math.random() * 5000) + 500,
      ecoScore: Math.floor(Math.random() * 300),
      loyaltyPoints: Math.floor(Math.random() * 200),
      aadhaarVerified: i % 2 === 0,
      licenseNumber: `KA01${2020000 + i}`,
    });
    users.push(user);
  }

  return { users, created, admin, fleetManager };
}

async function ensureVehicles() {
  const vehicles = [];
  const created = [];

  for (let i = 0; i < VEHICLE_CATALOG.length; i++) {
    const v = VEHICLE_CATALOG[i];
    let vehicle = await prisma.vehicle.findFirst({
      where: { name: v.name, brand: v.brand },
    });
    if (!vehicle) {
      vehicle = await prisma.vehicle.create({
        data: buildVehicleCreateData(v, i),
      });
      created.push(v.name);
    }
    vehicles.push(vehicle);
  }

  return { vehicles, created };
}

async function ensureReviews(vehicles, users) {
  if (users.length === 0) return 0;
  let created = 0;

  for (let i = 0; i < vehicles.length; i++) {
    const vehicle = vehicles[i];
    const reviewCount = await prisma.review.count({ where: { vehicleId: vehicle.id } });
    if (reviewCount > 0) continue;

    const user = users[i % users.length];
    await prisma.review.create({
      data: {
        userId: user.id,
        vehicleId: vehicle.id,
        rating: 3 + (i % 3),
        comment: 'Great ride with RentX!',
      },
    });
    created += 1;
  }

  return created;
}

async function ensureChargingStations() {
  let created = 0;

  for (const station of CHARGING_STATIONS) {
    const existing = await prisma.chargingStation.findFirst({ where: { name: station.name } });
    if (existing) continue;

    await prisma.chargingStation.create({
      data: {
        name: station.name,
        lat: station.lat,
        lng: station.lng,
        totalSlots: station.slots,
        availableSlots: station.available,
        pricePerUnit: station.price,
        address: `${station.name}, Bengaluru, Karnataka`,
      },
    });
    created += 1;
  }

  return created;
}

async function ensureSampleBookings(users, vehicles) {
  const existingBookings = await prisma.booking.count();
  if (existingBookings > 0) return 0;
  if (users.length < 3 || vehicles.length < 3) return 0;

  let created = 0;
  for (let i = 0; i < 3; i++) {
    const start = new Date();
    start.setHours(start.getHours() + 2);
    const end = new Date(start);
    end.setHours(end.getHours() + 4);

    await prisma.booking.create({
      data: {
        userId: users[i].id,
        vehicleId: vehicles[i].id,
        startTime: start,
        endTime: end,
        pickupLat: BENGALURU_LOCATIONS[0].lat,
        pickupLng: BENGALURU_LOCATIONS[0].lng,
        totalPrice: 500,
        surgeMultiplier: 1.2,
        status: 'CONFIRMED',
      },
    });
    created += 1;
  }

  return created;
}

async function main() {
  console.log('🌱 Seeding RentX AI database (idempotent: existing data is kept)...');

  const { users, created: createdUsers } = await ensureUsers();
  const { vehicles, created: createdVehicles } = await ensureVehicles();
  const createdReviews = await ensureReviews(vehicles, users);
  const createdStations = await ensureChargingStations();
  const createdBookings = await ensureSampleBookings(users, vehicles);

  console.log(
    `✅ Seed complete. Created: ${createdUsers.length} users, ${createdVehicles.length} vehicles, ` +
      `${createdReviews} reviews, ${createdStations} charging stations, ${createdBookings} bookings. ` +
      'Existing records were not changed.'
  );
  console.log('   Admin: admin@rentx.ai / password123');
  console.log('   Users: user1@rentx.ai - user10@rentx.ai / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
