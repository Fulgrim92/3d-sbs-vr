E ?= /tmp/claude-0/s/584410812072/scratchpad/tools/embree
O = -O3 -march=x86-64-v3 -ffast-math -fno-finite-math-only -fopenmp -std=c++17 -I$(E)/include -Wall -Wno-misleading-indentation
%: %.cpp msh.h $(wildcard *.h)
	g++ $(O) $< -o $@ -L$(E)/lib -lembree4 -ltbb -Wl,-rpath,$(E)/lib
