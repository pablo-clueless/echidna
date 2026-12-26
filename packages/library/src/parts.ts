import type { ComponentSpec } from "@echidna/core";

import snapdragon8EliteGen5Galaxy from "../parts/snapdragon-8-elite-gen-5-galaxy.json";
import laptopCoolerVapourChamber from "../parts/laptop-cooler-vapour-chamber.json";
import snapdragon8EliteGalaxy from "../parts/snapdragon-8-elite-galaxy.json";
import iphone18ProMaxBattery from "../parts/iphone-18-pro-max-battery.json";
import iphone18ProMaxDisplay from "../parts/iphone-18-pro-max-display.json";
import snapdragon8Gen2Galaxy from "../parts/snapdragon-8-gen-2-galaxy.json";
import snapdragon8Gen3Galaxy from "../parts/snapdragon-8-gen-3-galaxy.json";
import iphone18ProMaxCamera from "../parts/iphone-18-pro-max-camera.json";
import hybridInverter1kw12v from "../parts/hybrid-inverter-1kw-12v.json";
import hybridInverter3kw24v from "../parts/hybrid-inverter-3kw-24v.json";
import iphone18ProMaxBoard from "../parts/iphone-18-pro-max-board.json";
import linearActuatorHaptic from "../parts/linear-actuator-haptic.json";
import laptopCoolerHeatpipe from "../parts/laptop-cooler-heatpipe.json";
import djiMini3BatteryPlus from "../parts/dji-mini-3-battery-plus.json";
import laptopCoolerDualFan from "../parts/laptop-cooler-dual-fan.json";
import iphone18ProMaxPmic from "../parts/iphone-18-pro-max-pmic.json";
import djiMini4ProBattery from "../parts/dji-mini-4-pro-battery.json";
import buzzerModulePassive from "../parts/buzzer-module-passive.json";
import iphone18ProBattery from "../parts/iphone-18-pro-battery.json";
import iphone18ProDisplay from "../parts/iphone-18-pro-display.json";
import djiMini2Propellers from "../parts/dji-mini-2-propellers.json";
import djiMini3Propellers from "../parts/dji-mini-3-propellers.json";
import buzzerModuleActive from "../parts/buzzer-module-active.json";
import coinVibrationMotor from "../parts/coin-vibration-motor.json";
import wifiBluetoothRadio from "../parts/wifi-bluetooth-radio.json";
import djiMini3ProGimbal from "../parts/dji-mini-3-pro-gimbal.json";
import djiMini4ProGimbal from "../parts/dji-mini-4-pro-gimbal.json";
import iphone18ProCamera from "../parts/iphone-18-pro-camera.json";
import towerCoolerSingle from "../parts/tower-cooler-single.json";
import gamingLaptopBoard from "../parts/gaming-laptop-board.json";
import chargerBarrel240w from "../parts/charger-barrel-240w.json";
import djiMini3ProFrame from "../parts/dji-mini-3-pro-frame.json";
import djiMini4ProFrame from "../parts/dji-mini-4-pro-frame.json";
import acLoadsEssentials from "../parts/ac-loads-essentials.json";
import iphone18ProBoard from "../parts/iphone-18-pro-board.json";
import display14Oled120 from "../parts/display-14-oled-120.json";
import acLoadsWholeHome from "../parts/ac-loads-whole-home.json";
import galaxyS21Battery from "../parts/galaxy-s21-battery.json";
import galaxyS21Display from "../parts/galaxy-s21-display.json";
import galaxyS22Battery from "../parts/galaxy-s22-battery.json";
import galaxyS22Display from "../parts/galaxy-s22-display.json";
import galaxyS23Battery from "../parts/galaxy-s23-battery.json";
import galaxyS23Display from "../parts/galaxy-s23-display.json";
import galaxyS24Battery from "../parts/galaxy-s24-battery.json";
import galaxyS24Display from "../parts/galaxy-s24-display.json";
import galaxyS25Battery from "../parts/galaxy-s25-battery.json";
import galaxyS25Display from "../parts/galaxy-s25-display.json";
import galaxyS26Battery from "../parts/galaxy-s26-battery.json";
import galaxyS26Display from "../parts/galaxy-s26-display.json";
import bluetoothLeRadio from "../parts/bluetooth-le-radio.json";
import laptopCoolerThin from "../parts/laptop-cooler-thin.json";
import motors22071950kv from "../parts/motors-2207-1950kv.json";
import motors23062450kv from "../parts/motors-2306-2450kv.json";
import props5inTriblade from "../parts/props-5in-triblade.json";
import solarWifiMonitor from "../parts/solar-wifi-monitor.json";
import ledDisplayTm1637 from "../parts/led-display-tm1637.json";
import ledMatrixMax7219 from "../parts/led-matrix-max7219.json";
import iphone18ProPmic from "../parts/iphone-18-pro-pmic.json";
import snapdragon8Gen1 from "../parts/snapdragon-8-gen-1.json";
import galaxyQiCoil15w from "../parts/galaxy-qi-coil-15w.json";
import capacitorCeramic from "../parts/capacitor-ceramic.json";
import display16Qhd165 from "../parts/display-16-qhd-165.json";
import djiMini2Battery from "../parts/dji-mini-2-battery.json";
import djiMini3Battery from "../parts/dji-mini-3-battery.json";
import iphone13Battery from "../parts/iphone-13-battery.json";
import iphone13Display from "../parts/iphone-13-display.json";
import iphone14Battery from "../parts/iphone-14-battery.json";
import iphone14Display from "../parts/iphone-14-display.json";
import iphone15Battery from "../parts/iphone-15-battery.json";
import iphone15Display from "../parts/iphone-15-display.json";
import iphone16Battery from "../parts/iphone-16-battery.json";
import iphone16Display from "../parts/iphone-16-display.json";
import iphone17Battery from "../parts/iphone-17-battery.json";
import iphone17Display from "../parts/iphone-17-display.json";
import galaxyS21Camera from "../parts/galaxy-s21-camera.json";
import galaxyS22Camera from "../parts/galaxy-s22-camera.json";
import galaxyS23Camera from "../parts/galaxy-s23-camera.json";
import galaxyS24Camera from "../parts/galaxy-s24-camera.json";
import galaxyS25Camera from "../parts/galaxy-s25-camera.json";
import galaxyS26Camera from "../parts/galaxy-s26-camera.json";
import towerCoolerDual from "../parts/tower-cooler-dual.json";
import chargerUsbc100w from "../parts/charger-usbc-100w.json";
import fpvCameraAnalog from "../parts/fpv-camera-analog.json";
import lifepo412v100ah from "../parts/lifepo4-12v-100ah.json";
import lifepo424v100ah from "../parts/lifepo4-24v-100ah.json";
import lifepo424v200ah from "../parts/lifepo4-24v-200ah.json";
import djiMini2Motors from "../parts/dji-mini-2-motors.json";
import djiMini3Motors from "../parts/dji-mini-3-motors.json";
import lipo4s1500120c from "../parts/lipo-4s-1500-120c.json";
import lipo4s1300120c from "../parts/lipo-4s-1300-120c.json";
import djiMini2Gimbal from "../parts/dji-mini-2-gimbal.json";
import lightSensorLdr from "../parts/light-sensor-ldr.json";
import iphone13Camera from "../parts/iphone-13-camera.json";
import iphone14Camera from "../parts/iphone-14-camera.json";
import iphone15Camera from "../parts/iphone-15-camera.json";
import iphone16Camera from "../parts/iphone-16-camera.json";
import iphone17Camera from "../parts/iphone-17-camera.json";
import galaxyS21Board from "../parts/galaxy-s21-board.json";
import galaxyS22Board from "../parts/galaxy-s22-board.json";
import galaxyS23Board from "../parts/galaxy-s23-board.json";
import galaxyS24Board from "../parts/galaxy-s24-board.json";
import galaxyS25Board from "../parts/galaxy-s25-board.json";
import galaxyS26Board from "../parts/galaxy-s26-board.json";
import magsafeCoil15w from "../parts/magsafe-coil-15w.json";
import magsafeCoil25w from "../parts/magsafe-coil-25w.json";
import sodimmDdr516gb from "../parts/sodimm-ddr5-16gb.json";
import sodimmDdr532gb from "../parts/sodimm-ddr5-32gb.json";
import sodimmDdr416gb from "../parts/sodimm-ddr4-16gb.json";
import chargerUsbc45w from "../parts/charger-usbc-45w.json";
import chargerUsbc65w from "../parts/charger-usbc-65w.json";
import pvArray10x450w from "../parts/pv-array-10x450w.json";
import lcd1602Pcf8574 from "../parts/lcd-1602-pcf8574.json";
import ultrabookBoard from "../parts/ultrabook-board.json";
import djiMini2Frame from "../parts/dji-mini-2-frame.json";
import iphone13Board from "../parts/iphone-13-board.json";
import iphone14Board from "../parts/iphone-14-board.json";
import iphone15Board from "../parts/iphone-15-board.json";
import iphone16Board from "../parts/iphone-16-board.json";
import iphone17Board from "../parts/iphone-17-board.json";
import galaxyS21Pmic from "../parts/galaxy-s21-pmic.json";
import galaxyS22Pmic from "../parts/galaxy-s22-pmic.json";
import galaxyS23Pmic from "../parts/galaxy-s23-pmic.json";
import galaxyS24Pmic from "../parts/galaxy-s24-pmic.json";
import galaxyS25Pmic from "../parts/galaxy-s25-pmic.json";
import galaxyS26Pmic from "../parts/galaxy-s26-pmic.json";
import ppgSensor4led from "../parts/ppg-sensor-4led.json";
import ppgSensor2led from "../parts/ppg-sensor-2led.json";
import ryzen77800x3d from "../parts/ryzen-7-7800x3d.json";
import battery3s54wh from "../parts/battery-3s-54wh.json";
import battery3s72wh from "../parts/battery-3s-72wh.json";
import battery4s80wh from "../parts/battery-4s-80wh.json";
import battery4s99wh from "../parts/battery-4s-99wh.json";
import pvArray2x200w from "../parts/pv-array-2x200w.json";
import pvArray6x450w from "../parts/pv-array-6x450w.json";
import snapdragon888 from "../parts/snapdragon-888.json";
import djiO3AirUnit from "../parts/dji-o3-air-unit.json";
import iphone13Pmic from "../parts/iphone-13-pmic.json";
import iphone14Pmic from "../parts/iphone-14-pmic.json";
import iphone15Pmic from "../parts/iphone-15-pmic.json";
import iphone16Pmic from "../parts/iphone-16-pmic.json";
import iphone17Pmic from "../parts/iphone-17-pmic.json";
import raspberryPi4 from "../parts/raspberry-pi-4.json";
import raspberryPi5 from "../parts/raspberry-pi-5.json";
import arduinoUnoR4 from "../parts/arduino-uno-r4.json";
import coreI714700k from "../parts/core-i7-14700k.json";
import rtx4070Super from "../parts/rtx-4070-super.json";
import aioCooler360 from "../parts/aio-cooler-360.json";
import display14Fhd from "../parts/display-14-fhd.json";
import acLoadsCabin from "../parts/ac-loads-cabin.json";
import rgbLedApa102 from "../parts/rgb-led-apa102.json";
import watchBattery from "../parts/watch-battery.json";
import watchDisplay from "../parts/watch-display.json";
import esp32Devkitc from "../parts/esp32-devkitc.json";
import appleA20Pro from "../parts/apple-a20-pro.json";
import ryzen97950x from "../parts/ryzen-9-7950x.json";
import coreI512400 from "../parts/core-i5-12400.json";
import ddr532gbKit from "../parts/ddr5-32gb-kit.json";
import ddr432gbKit from "../parts/ddr4-32gb-kit.json";
import fpvFrame5in from "../parts/fpv-frame-5in.json";
import liion4s4000 from "../parts/liion-4s-4000.json";
import oledSsd1306 from "../parts/oled-ssd1306.json";
import qualcommX60 from "../parts/qualcomm-x60.json";
import qualcommX65 from "../parts/qualcomm-x65.json";
import qualcommX70 from "../parts/qualcomm-x70.json";
import qualcommX71 from "../parts/qualcomm-x71.json";
import qualcommX80 from "../parts/qualcomm-x80.json";
import bandBattery from "../parts/band-battery.json";
import bandDisplay from "../parts/band-display.json";
import nmosIrlz44n from "../parts/nmos-irlz44n.json";
import lcd1602I2c from "../parts/lcd-1602-i2c.json";
import ryzen57600 from "../parts/ryzen-5-7600.json";
import nvmeSsd1tb from "../parts/nvme-ssd-1tb.json";
import wifi6eCard from "../parts/wifi-6e-card.json";
import esc4in155a from "../parts/esc-4in1-55a.json";
import esc4in145a from "../parts/esc-4in1-45a.json";
import esc4in130a from "../parts/esc-4in1-30a.json";
import pirHcSr501 from "../parts/pir-hc-sr501.json";
import watchBoard from "../parts/watch-board.json";
import nmos2n7000 from "../parts/nmos-2n7000.json";
import switchSpst from "../parts/switch-spst.json";
import switchPush from "../parts/switch-push.json";
import wifi7Card from "../parts/wifi-7-card.json";
import fcF730x30 from "../parts/fc-f7-30x30.json";
import lamp12v5w from "../parts/lamp-12v-5w.json";
import watchPmic from "../parts/watch-pmic.json";
import bandBoard from "../parts/band-board.json";
import npn2n3904 from "../parts/npn-2n3904.json";
import pnp2n3906 from "../parts/pnp-2n3906.json";
import pmosBs250 from "../parts/pmos-bs250.json";
import buzzer12v from "../parts/buzzer-12v.json";
import rx7800Xt from "../parts/rx-7800-xt.json";
import appleA15 from "../parts/apple-a15.json";
import appleA16 from "../parts/apple-a16.json";
import appleA18 from "../parts/apple-a18.json";
import appleA19 from "../parts/apple-a19.json";
import watchSoc from "../parts/watch-soc.json";
import bandPmic from "../parts/band-pmic.json";
import imu6axis from "../parts/imu-6axis.json";
import dcSupply from "../parts/dc-supply.json";
import x670eAtx from "../parts/x670e-atx.json";
import psu1000w from "../parts/psu-1000w.json";
import resistor from "../parts/resistor.json";
import appleC2 from "../parts/apple-c2.json";
import bandSoc from "../parts/band-soc.json";
import b650Atx from "../parts/b650-atx.json";
import b760Atx from "../parts/b760-atx.json";
import rtx4060 from "../parts/rtx-4060.json";
import rtx4090 from "../parts/rtx-4090.json";
import psu550w from "../parts/psu-550w.json";
import psu750w from "../parts/psu-750w.json";
import ds18b20 from "../parts/ds18b20.json";
import led5mm from "../parts/led-5mm.json";
import ldo3v3 from "../parts/ldo-3v3.json";
import hcSr04 from "../parts/hc-sr04.json";
import ground from "../parts/ground.json";
import bme280 from "../parts/bme280.json";

/** Every bundled part. The JSON is checked against `schema/component.schema.json` in tests. */
export const parts = [
  dcSupply,
  ground,
  resistor,
  capacitorCeramic,
  switchSpst,
  switchPush,
  led5mm,
  ldo3v3,
  npn2n3904,
  pnp2n3906,
  nmos2n7000,
  pmosBs250,
  raspberryPi4,
  raspberryPi5,
  esp32Devkitc,
  arduinoUnoR4,
  bme280,
  hcSr04,
  ds18b20,
  b650Atx,
  b760Atx,
  x670eAtx,
  ryzen57600,
  ryzen77800x3d,
  ryzen97950x,
  coreI512400,
  coreI714700k,
  rtx4060,
  rtx4070Super,
  rtx4090,
  rx7800Xt,
  ddr532gbKit,
  ddr432gbKit,
  nvmeSsd1tb,
  towerCoolerSingle,
  towerCoolerDual,
  aioCooler360,
  psu550w,
  psu750w,
  psu1000w,
  ultrabookBoard,
  gamingLaptopBoard,
  battery3s54wh,
  battery3s72wh,
  battery4s80wh,
  battery4s99wh,
  sodimmDdr516gb,
  sodimmDdr532gb,
  sodimmDdr416gb,
  wifi6eCard,
  wifi7Card,
  display14Fhd,
  display14Oled120,
  display16Qhd165,
  laptopCoolerThin,
  laptopCoolerDualFan,
  laptopCoolerHeatpipe,
  laptopCoolerVapourChamber,
  chargerUsbc45w,
  chargerUsbc65w,
  chargerUsbc100w,
  chargerBarrel240w,
  djiMini2Frame,
  djiMini3ProFrame,
  djiMini4ProFrame,
  fpvFrame5in,
  djiMini2Motors,
  djiMini3Motors,
  motors22071950kv,
  motors23062450kv,
  djiMini2Propellers,
  djiMini3Propellers,
  props5inTriblade,
  djiMini2Battery,
  djiMini3Battery,
  djiMini4ProBattery,
  djiMini3BatteryPlus,
  lipo4s1500120c,
  lipo4s1300120c,
  liion4s4000,
  esc4in155a,
  esc4in145a,
  esc4in130a,
  fcF730x30,
  djiMini2Gimbal,
  djiMini3ProGimbal,
  djiMini4ProGimbal,
  fpvCameraAnalog,
  djiO3AirUnit,
  iphone13Board,
  iphone13Battery,
  iphone13Display,
  iphone13Camera,
  iphone13Pmic,
  iphone14Board,
  iphone14Battery,
  iphone14Display,
  iphone14Camera,
  iphone14Pmic,
  iphone15Board,
  iphone15Battery,
  iphone15Display,
  iphone15Camera,
  iphone15Pmic,
  iphone16Board,
  iphone16Battery,
  iphone16Display,
  iphone16Camera,
  iphone16Pmic,
  iphone17Board,
  iphone17Battery,
  iphone17Display,
  iphone17Camera,
  iphone17Pmic,
  iphone18ProBoard,
  iphone18ProBattery,
  iphone18ProDisplay,
  iphone18ProCamera,
  iphone18ProPmic,
  iphone18ProMaxBoard,
  iphone18ProMaxBattery,
  iphone18ProMaxDisplay,
  iphone18ProMaxCamera,
  iphone18ProMaxPmic,
  galaxyS21Board,
  galaxyS21Battery,
  galaxyS21Display,
  galaxyS21Camera,
  galaxyS21Pmic,
  galaxyS22Board,
  galaxyS22Battery,
  galaxyS22Display,
  galaxyS22Camera,
  galaxyS22Pmic,
  galaxyS23Board,
  galaxyS23Battery,
  galaxyS23Display,
  galaxyS23Camera,
  galaxyS23Pmic,
  galaxyS24Board,
  galaxyS24Battery,
  galaxyS24Display,
  galaxyS24Camera,
  galaxyS24Pmic,
  galaxyS25Board,
  galaxyS25Battery,
  galaxyS25Display,
  galaxyS25Camera,
  galaxyS25Pmic,
  galaxyS26Board,
  galaxyS26Battery,
  galaxyS26Display,
  galaxyS26Camera,
  galaxyS26Pmic,
  appleA15,
  appleA16,
  appleA18,
  appleA19,
  appleA20Pro,
  snapdragon888,
  snapdragon8Gen1,
  snapdragon8Gen2Galaxy,
  snapdragon8Gen3Galaxy,
  snapdragon8EliteGalaxy,
  snapdragon8EliteGen5Galaxy,
  qualcommX60,
  qualcommX65,
  qualcommX70,
  qualcommX71,
  qualcommX80,
  appleC2,
  magsafeCoil15w,
  magsafeCoil25w,
  galaxyQiCoil15w,
  watchBoard,
  watchBattery,
  watchDisplay,
  watchSoc,
  watchPmic,
  bandBoard,
  bandBattery,
  bandDisplay,
  bandSoc,
  bandPmic,
  ppgSensor4led,
  ppgSensor2led,
  imu6axis,
  linearActuatorHaptic,
  coinVibrationMotor,
  wifiBluetoothRadio,
  bluetoothLeRadio,
  acLoadsCabin,
  acLoadsEssentials,
  acLoadsWholeHome,
  buzzer12v,
  hybridInverter1kw12v,
  hybridInverter3kw24v,
  lamp12v5w,
  lifepo412v100ah,
  lifepo424v100ah,
  lifepo424v200ah,
  nmosIrlz44n,
  pirHcSr501,
  pvArray10x450w,
  pvArray2x200w,
  pvArray6x450w,
  solarWifiMonitor,
  oledSsd1306,
  ledMatrixMax7219,
  rgbLedApa102,
  buzzerModulePassive,
  ledDisplayTm1637,
  lcd1602I2c,
  lcd1602Pcf8574,
  buzzerModuleActive,
  lightSensorLdr,
] as unknown as ComponentSpec[];

export const partsById: ReadonlyMap<string, ComponentSpec> = new Map(parts.map((p) => [p.id, p]));
