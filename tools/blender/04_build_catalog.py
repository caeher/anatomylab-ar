import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from catalog import catalog
out=catalog(read(T/'inventory.json'),dict(male=read(V/'baseline_male.json')['measurements'],female=read(T/'female.json')))
dump(C,out)
print(len(out['groups']),len(out['sourceInventory']),out['attributions'])
